/*
  Self-contained SHA-256 + HMAC-SHA256 (FIPS 180-4, RFC 2104), so signing works the same
  on every ESP32 Arduino core (2.x, 3.x and 4.x — core 4 removed mbedtls_md_hmac_*).
  The web side checks these constants against src/stage3/link/firmware-hmac.test.ts.
*/
#pragma once
#include <stdint.h>
#include <string.h>

static const uint32_t SILAB_K[64] = {
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
};

static const uint32_t SILAB_H0[8] = {
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
};

typedef struct {
  uint32_t h[8];
  uint8_t buf[64];
  uint32_t used;   // bytes waiting in buf
  uint64_t total;  // bytes hashed so far
} silab_sha256;

#define SILAB_ROR(x, n) (((x) >> (n)) | ((x) << (32 - (n))))

static void silab_sha256_block(silab_sha256 *s, const uint8_t *p) {
  uint32_t w[64];
  for (int i = 0; i < 16; i++) w[i] = ((uint32_t)p[i * 4] << 24) | ((uint32_t)p[i * 4 + 1] << 16) | ((uint32_t)p[i * 4 + 2] << 8) | p[i * 4 + 3];
  for (int i = 16; i < 64; i++) {
    uint32_t s0 = SILAB_ROR(w[i - 15], 7) ^ SILAB_ROR(w[i - 15], 18) ^ (w[i - 15] >> 3);
    uint32_t s1 = SILAB_ROR(w[i - 2], 17) ^ SILAB_ROR(w[i - 2], 19) ^ (w[i - 2] >> 10);
    w[i] = w[i - 16] + s0 + w[i - 7] + s1;
  }
  uint32_t a = s->h[0], b = s->h[1], c = s->h[2], d = s->h[3], e = s->h[4], f = s->h[5], g = s->h[6], h = s->h[7];
  for (int i = 0; i < 64; i++) {
    uint32_t S1 = SILAB_ROR(e, 6) ^ SILAB_ROR(e, 11) ^ SILAB_ROR(e, 25);
    uint32_t ch = (e & f) ^ (~e & g);
    uint32_t t1 = h + S1 + ch + SILAB_K[i] + w[i];
    uint32_t S0 = SILAB_ROR(a, 2) ^ SILAB_ROR(a, 13) ^ SILAB_ROR(a, 22);
    uint32_t mj = (a & b) ^ (a & c) ^ (b & c);
    uint32_t t2 = S0 + mj;
    h = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
  }
  s->h[0] += a; s->h[1] += b; s->h[2] += c; s->h[3] += d; s->h[4] += e; s->h[5] += f; s->h[6] += g; s->h[7] += h;
}

static void silab_sha256_init(silab_sha256 *s) {
  memcpy(s->h, SILAB_H0, sizeof(SILAB_H0));
  s->used = 0;
  s->total = 0;
}

static void silab_sha256_update(silab_sha256 *s, const uint8_t *data, size_t len) {
  s->total += len;
  while (len > 0) {
    uint32_t take = 64 - s->used;
    if (take > len) take = (uint32_t)len;
    memcpy(s->buf + s->used, data, take);
    s->used += take;
    data += take;
    len -= take;
    if (s->used == 64) {
      silab_sha256_block(s, s->buf);
      s->used = 0;
    }
  }
}

static void silab_sha256_final(silab_sha256 *s, uint8_t out[32]) {
  uint64_t bits = s->total * 8;
  uint8_t pad = 0x80;
  silab_sha256_update(s, &pad, 1);
  uint8_t zero = 0;
  while (s->used != 56) silab_sha256_update(s, &zero, 1);
  uint8_t len[8];
  for (int i = 0; i < 8; i++) len[i] = (uint8_t)(bits >> (56 - i * 8));
  silab_sha256_update(s, len, 8);
  for (int i = 0; i < 8; i++) {
    out[i * 4] = (uint8_t)(s->h[i] >> 24);
    out[i * 4 + 1] = (uint8_t)(s->h[i] >> 16);
    out[i * 4 + 2] = (uint8_t)(s->h[i] >> 8);
    out[i * 4 + 3] = (uint8_t)s->h[i];
  }
}

/** HMAC-SHA256 for keys up to 64 bytes (ours are 16). */
static void silab_hmac_sha256(const uint8_t *key, size_t keyLen, const uint8_t *msg, size_t msgLen, uint8_t out[32]) {
  uint8_t k[64];
  memset(k, 0, sizeof(k));
  memcpy(k, key, keyLen > 64 ? 64 : keyLen);
  uint8_t pad[64];
  silab_sha256 s;
  for (int i = 0; i < 64; i++) pad[i] = k[i] ^ 0x36;
  silab_sha256_init(&s);
  silab_sha256_update(&s, pad, 64);
  silab_sha256_update(&s, msg, msgLen);
  uint8_t inner[32];
  silab_sha256_final(&s, inner);
  for (int i = 0; i < 64; i++) pad[i] = k[i] ^ 0x5c;
  silab_sha256_init(&s);
  silab_sha256_update(&s, pad, 64);
  silab_sha256_update(&s, inner, 32);
  silab_sha256_final(&s, out);
}
