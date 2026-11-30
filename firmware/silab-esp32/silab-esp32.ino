/*
  SI Lab kit firmware — ESP32 DevKit (ESP32-WROOM-32), Arduino core 2.x or 3.x
  Virtual SI Lab · Stage 3 of every career uses this one board.

  Talks the same JSON-lines protocol as the web lab (src/stage3/link/protocol.ts):
    USB  : 115200 baud, one JSON object per line
    Cloud: MQTT  silab/<ROOM>/up   (board -> web)   silab/<ROOM>/down (web -> board)
  Board -> web : {"t":"h",...} hello · {"t":"s",...} state · {"t":"e","ev":"btn","v":1} · {"t":"ack","id":5,"ok":true}
  Web -> board : {"t":"c","led":1,"relay":0,"servo":90,"rgb":"#ff0000","buzz":880,"ms":200}
                 {"t":"cfg","every":500,"key":"<32 hex>","room":"ABC123","fb":32,"wifi":"ssid","pass":"…","broker":"broker.hivemq.com"}
  Signed lines (Platform lab): ...,"sig":"<first 16 hex of HMAC-SHA256(key, json without sig)>"}

  Libraries (Arduino Library Manager): ArduinoJson (7.x), PubSubClient, DHT sensor library (Adafruit),
  Adafruit Unified Sensor, ESP32Servo, Adafruit NeoPixel.
  Wiring: see README.md in this folder. Compiled with esp32 core 4.0.0 (ESP32 Dev Module).
*/
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <DHT.h>
#include <ESP32Servo.h>
#include <Adafruit_NeoPixel.h>
#include <Preferences.h>
#include "silab_hmac.h"  // own SHA-256/HMAC: works on ESP32 core 2.x, 3.x and 4.x

// ---------- pins (change here if your wiring differs) ----------
#define PIN_DHT 4      // DHT22 data (with 10k pull-up to 3V3 if your module has none)
#define PIN_LDR 34     // LDR divider: 3V3 - LDR - GPIO34 - 10k - GND  (brighter = higher)
#define PIN_POT 35     // potentiometer wiper (ends to 3V3 and GND)
#define PIN_BTN 27     // push button to GND (internal pull-up)
#define PIN_LED 2      // LED + 220 ohm (GPIO2 is also the on-board blue LED)
#define PIN_RELAY 26   // relay module IN (drives the 5 V fan)
#define PIN_SERVO 18   // SG90 signal (servo powered from 5 V, common GND)
#define PIN_BUZZ 19    // passive buzzer (+ to GPIO19 via 100 ohm, - to GND)
// The buzzer gets its own PWM channel. tone() would take the next free channel, which shares
// a timer with the servo's channel 0, and retuning that timer to the beep makes the servo jump.
// Channel 4 runs on timer 2, away from the servo.
#define BUZZ_CH 4
#define PIN_RGB 23     // WS2812 / NeoPixel strip DIN (strip powered from 5 V)
#define RGB_COUNT 8
#define RELAY_ACTIVE_LOW 1  // most blue relay modules switch ON when IN is LOW; set 0 if yours is active-HIGH

const char *FW = "silab-esp32 1.0";

DHT dht(PIN_DHT, DHT22);
Servo servo;
Adafruit_NeoPixel strip(RGB_COUNT, PIN_RGB, NEO_GRB + NEO_KHZ800);
Preferences prefs;
WiFiClient net;
PubSubClient mqtt(net);

String wifiSsid, wifiPass, room, key, broker = "broker.hivemq.com", devId;
String devMac;
uint32_t every = 500, lastReport = 0, seq = 0, buzzUntil = 0, lastDht = 0, lastWifiTry = 0, lastMqttTry = 0, lastStep = 0;
uint32_t mqttGap = 5000; // grows 5 s → 60 s while the broker is unreachable
float temp = NAN, hum = NAN, servoPos = 90, fbTemp = 0;  // fbTemp: board-side backup rule (0 = off)
int servoTarget = 90, buzz = 0;
uint8_t led = 0, relay = 0;
uint32_t rgb = 0;
int btnStable = 1, btnLast = 1;
uint32_t btnChangedAt = 0;
String serialBuf;

// ---------- helpers ----------
String hmac16(const String &payload) {
  uint8_t k[32];
  size_t kl = 0;
  for (size_t i = 0; i + 1 < key.length() && kl < sizeof(k); i += 2) k[kl++] = strtoul(key.substring(i, i + 2).c_str(), nullptr, 16);
  uint8_t out[32];
  silab_hmac_sha256(k, kl, (const uint8_t *)payload.c_str(), payload.length(), out);
  char hex[17];
  for (int i = 0; i < 8; i++) sprintf(hex + i * 2, "%02x", out[i]);
  return String(hex);
}

String topicUp() { return "silab/" + room + "/up"; }
String topicDown() { return "silab/" + room + "/down"; }

/** send one line to USB and, when connected, to the cloud. State and events are signed when a key is set. */
void sendLine(String json, bool sign) {
  if (sign && key.length() == 32) json = json.substring(0, json.length() - 1) + ",\"sig\":\"" + hmac16(json) + "\"}";
  Serial.println(json);
  if (mqtt.connected() && room.length()) mqtt.publish(topicUp().c_str(), json.c_str());
}

void sendHello() {
  JsonDocument d;
  d["t"] = "h";
  d["fw"] = FW;
  d["id"] = devId;
  JsonArray caps = d["caps"].to<JsonArray>();
  for (const char *c : {"dht", "ldr", "pot", "btn", "led", "relay", "servo", "buzz", "rgb"}) caps.add(c);
  String s;
  serializeJson(d, s);
  sendLine(s, false);
}

String rgbHex() {
  char b[8];
  sprintf(b, "#%06lx", (unsigned long)(rgb & 0xFFFFFF));
  return String(b);
}

void report() {
  JsonDocument d;
  d["t"] = "s";
  d["seq"] = ++seq;
  if (isnan(temp)) d["temp"] = nullptr; else d["temp"] = round(temp * 10) / 10.0;
  if (isnan(hum)) d["hum"] = nullptr; else d["hum"] = (int)round(hum);
  d["light"] = analogRead(PIN_LDR);
  d["pot"] = analogRead(PIN_POT);
  d["btn"] = btnStable == LOW ? 1 : 0;
  d["led"] = led;
  d["relay"] = relay;
  d["servo"] = (int)round(servoPos);
  d["rgb"] = rgbHex();
  d["buzz"] = buzz;
  d["up"] = millis();
  if (WiFi.status() == WL_CONNECTED) d["rssi"] = WiFi.RSSI();
  String s;
  serializeJson(d, s);
  sendLine(s, true);
}

void ack(JsonVariant id, bool ok, const char *err = nullptr) {
  JsonDocument d;
  d["t"] = "ack";
  if (!id.isNull()) d["id"] = id;
  d["ok"] = ok;
  if (err) d["err"] = err;
  String s;
  serializeJson(d, s);
  sendLine(s, false);
}

void applyOutputs() {
  digitalWrite(PIN_LED, led ? HIGH : LOW);
  digitalWrite(PIN_RELAY, (relay ^ RELAY_ACTIVE_LOW) ? HIGH : LOW);
  for (int i = 0; i < RGB_COUNT; i++) strip.setPixelColor(i, (rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255);
  strip.show();
}

void saveConfig() {
  prefs.putString("ssid", wifiSsid);
  prefs.putString("pass", wifiPass);
  prefs.putString("room", room);
  prefs.putString("key", key);
  prefs.putString("broker", broker);
  prefs.putUInt("every", every);
  prefs.putFloat("fb", fbTemp);
}

// ---------- incoming lines (USB or cloud) ----------
/** fromUsb: settings (Wi-Fi, room, key, broker) are only accepted over the USB cable, never from the cloud */

void buzzSetup() {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcAttachChannel(PIN_BUZZ, 2000, 10, BUZZ_CH);
  ledcWriteTone(PIN_BUZZ, 0);
#else
  ledcSetup(BUZZ_CH, 2000, 10);
  ledcAttachPin(PIN_BUZZ, BUZZ_CH);
  ledcWriteTone(BUZZ_CH, 0);
#endif
}
void buzzTone(uint32_t hz) {
#if ESP_ARDUINO_VERSION_MAJOR >= 3
  ledcWriteTone(PIN_BUZZ, hz);
#else
  ledcWriteTone(BUZZ_CH, hz);
#endif
}

void handleLine(const String &line, bool fromUsb) {
  JsonDocument d;
  if (deserializeJson(d, line)) return;
  const char *t = d["t"] | "";
  JsonVariant id = d["id"];
  if (strcmp(t, "c") == 0) {
    if (d["led"].is<int>()) led = d["led"].as<int>() ? 1 : 0;
    if (d["relay"].is<int>()) relay = d["relay"].as<int>() ? 1 : 0;
    if (d["servo"].is<int>()) servoTarget = constrain(d["servo"].as<int>(), 0, 180);
    if (d["rgb"].is<const char *>()) {
      const char *c = d["rgb"];
      if (strlen(c) == 7 && c[0] == '#') rgb = strtoul(c + 1, nullptr, 16);
    }
    if (d["buzz"].is<int>()) {
      buzz = constrain(d["buzz"].as<int>(), 0, 5000);
      uint32_t ms = constrain(d["ms"] | 300, 0, 5000);
      buzzTone(buzz > 0 ? buzz : 0);
      buzzUntil = millis() + ms;
    }
    applyOutputs();
    ack(id, true);
    report();
  } else if (strcmp(t, "cfg") == 0) {
    bool netChanged = false;
    bool secret = !d["key"].isNull() || !d["room"].isNull() || !d["broker"].isNull() || !d["wifi"].isNull() || !d["pass"].isNull();
    if (secret && !fromUsb) {
      ack(id, false, "settings only over USB");
      return;
    }
    if (d["every"].is<int>()) every = constrain(d["every"].as<int>(), 200, 10000);
    if (d["key"].is<const char *>()) key = String((const char *)d["key"]);
    if (d["fb"].is<float>()) fbTemp = constrain(d["fb"].as<float>(), 0, 80);
    if (d["room"].is<const char *>()) { room = String((const char *)d["room"]); netChanged = true; }
    if (d["broker"].is<const char *>()) { broker = String((const char *)d["broker"]); netChanged = true; }
    if (d["wifi"].is<const char *>()) { wifiSsid = String((const char *)d["wifi"]); netChanged = true; }
    if (d["pass"].is<const char *>()) { wifiPass = String((const char *)d["pass"]); netChanged = true; }
    saveConfig();
    ack(id, true);
    if (netChanged) {
      mqtt.disconnect();
      WiFi.disconnect();
      lastWifiTry = 0;
    }
    sendHello();
    report();
  }
}

void onMqtt(char *topic, byte *payload, unsigned int len) {
  String s;
  s.reserve(len);
  for (unsigned int i = 0; i < len; i++) s += (char)payload[i];
  handleLine(s, false);
}

// ---------- network (cloud mode is optional: USB works without Wi-Fi) ----------
void keepNetwork() {
  if (wifiSsid.length() == 0) return;
  if (WiFi.status() != WL_CONNECTED) {
    if (millis() - lastWifiTry > 10000 || lastWifiTry == 0) {
      lastWifiTry = millis();
      WiFi.mode(WIFI_STA);
      WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
    }
    return;
  }
  if (room.length() == 0 || mqtt.connected()) return;
  if (millis() - lastMqttTry < mqttGap) return;
  lastMqttTry = millis();
  mqtt.setServer(broker.c_str(), 1883);
  mqtt.setCallback(onMqtt);
  mqtt.setBufferSize(512);
  mqtt.setSocketTimeout(2);
  net.setConnectionTimeout(1500);
  // the full MAC: unique per board, so kits in one class never kick each other off the broker
  String cid = "silab-" + devMac;
  // Last Will: the broker tells the web "this board went offline" if we vanish
  String will = "{\"t\":\"e\",\"ev\":\"off\",\"v\":1}";
  if (mqtt.connect(cid.c_str(), topicUp().c_str(), 1, false, will.c_str())) {
    mqtt.subscribe(topicDown().c_str(), 1);
    sendHello();
    mqttGap = 5000;
  } else {
    mqttGap = min<uint32_t>(mqttGap * 2, 60000);
  }
}

// ---------- main ----------
void setup() {
  Serial.setRxBufferSize(1024);
  Serial.begin(115200);
  pinMode(PIN_BTN, INPUT_PULLUP);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_RELAY, OUTPUT);
  digitalWrite(PIN_RELAY, RELAY_ACTIVE_LOW ? HIGH : LOW); // off before anything else runs
  analogReadResolution(12);
  uint64_t mac = ESP.getEfuseMac();
  char idb[13];
  sprintf(idb, "%04X%08X", (uint16_t)(mac >> 32), (uint32_t)mac);
  devMac = String(idb);
  devId = devMac.substring(0, 6);
  prefs.begin("silab", false);
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");
  room = prefs.getString("room", "");
  key = prefs.getString("key", "");
  broker = prefs.getString("broker", "broker.hivemq.com");
  every = prefs.getUInt("every", 500);
  fbTemp = prefs.getFloat("fb", 0);
  dht.begin();
  servo.setPeriodHertz(50);
  servo.attach(PIN_SERVO, 500, 2400);
  servo.write(90);
  buzzSetup(); // after the servo, on its own timer
  strip.begin();
  strip.setBrightness(80);
  applyOutputs();
  delay(300);
  sendHello();
}

void loop() {
  uint32_t now = millis();
  // USB lines
  while (Serial.available()) {
    char c = (char)Serial.read();
    if (c == '\n') {
      serialBuf.trim();
      if (serialBuf.length()) handleLine(serialBuf, true);
      serialBuf = "";
    } else if (serialBuf.length() < 600) serialBuf += c;
  }
  keepNetwork();
  if (mqtt.connected()) mqtt.loop();
  // DHT22 can only be read every 2 s
  if (now - lastDht >= 2000) {
    lastDht = now;
    float t = dht.readTemperature(), h = dht.readHumidity();
    if (!isnan(t)) temp = t;
    if (!isnan(h)) hum = h;
    // backup rule on the board itself: works even when Wi-Fi or the cloud is down
    if (fbTemp > 0 && !isnan(temp) && temp > fbTemp && !relay) {
      relay = 1;
      applyOutputs();
      report();
    }
  }
  // servo travels smoothly so the reported angle follows the arm (SG90 ~ 240 deg/s)
  if (now - lastStep >= 20) {
    float dt = (now - lastStep) / 1000.0;
    lastStep = now;
    float step = 240 * dt;
    if (fabs(servoTarget - servoPos) <= step) servoPos = servoTarget;
    else servoPos += (servoTarget > servoPos ? step : -step);
    servo.write((int)round(servoPos));
  }
  // button with 30 ms debounce, event on every change
  int b = digitalRead(PIN_BTN);
  if (b != btnLast) { btnLast = b; btnChangedAt = now; }
  if (now - btnChangedAt > 30 && b != btnStable) {
    btnStable = b;
    JsonDocument d;
    d["t"] = "e";
    d["seq"] = ++seq;
    d["ev"] = "btn";
    d["v"] = btnStable == LOW ? 1 : 0;
    String s;
    serializeJson(d, s);
    sendLine(s, true);
  }
  if (buzz && now >= buzzUntil) { buzz = 0; buzzTone(0); }
  if (now - lastReport >= every) { lastReport = now; report(); }
}
