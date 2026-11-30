/**
 * Real course codes from the B.Eng. curriculum (revised B.E. 2570, V.70.1) and its
 * Year Plan 2570 (V.70.2): which courses each career builds on, and the 4-year journey.
 * Short bilingual labels; the full English course title is kept for tooltips.
 */
import type { RoomId } from './RoomArt'

export interface Course {
  code: string
  th: string
  en: string
  full: string
  elective?: boolean
}

const c = (code: string, th: string, en: string, full: string, elective = false): Course => ({ code, th, en, full, elective })

export const ROOM_COURSES: Record<RoomId, Course[]> = {
  aiot: [
    c('SI302', 'AIoT และระบบควบคุมฝังตัว', 'Applied AIoT & Embedded Control', 'Applied Artificial Intelligence of Things and Embedded Control Systems'),
    c('EL237', 'วงจรไฟฟ้าและอิเล็กทรอนิกส์', 'Circuits & Electronics', 'Circuits and Electronics for Intelligent Systems'),
    c('SI403', 'เซนเซอร์และตัวขับเร้า', 'Sensors & Actuators', 'Sensors and Actuators', true),
    c('SI402', 'Edge Computing และ AIoT ขั้นสูง', 'Edge Computing & Advanced AIoT', 'Edge Computing and Advanced Artificial Intelligence of Things', true),
    c('SI415', 'ระบบสมองกลฝังตัวขั้นสูง', 'Advanced Embedded Systems', 'Advanced Embedded Systems', true),
  ],
  av: [
    c('SI408', 'ระบบควบคุมการแสดงผลและสภาพแวดล้อมอัจฉริยะ', 'Intelligent Display & Environment Control', 'Intelligent Display and Environment Control Systems', true),
    c('SI409', 'สัญญาณเสียงและระบบเสียงเชิงพื้นที่', 'Audio Signal Processing & Spatial Audio', 'Audio Signal Processing and Spatial Audio Systems', true),
    c('SI202', 'สัญญาณและระบบ', 'Signals & Systems', 'Signals and Systems'),
    c('EL239', 'การควบคุมและประสานสัญญาณดิจิทัล', 'Digital Control & Signal Sync', 'Digital Systems Control and Signal Synchronization'),
    c('SI412', 'คอมพิวเตอร์วิทัศน์', 'Computer Vision', 'Computer Vision', true),
  ],
  twin: [
    c('SI305', 'ดิจิทัลทวินและวิศวกรรมการจำลองระบบ', 'Digital Twin & Simulation Engineering', 'Digital Twin and Simulation Systems Engineering'),
    c('SI201', 'การจำลองสามมิติและการประมวลผลเชิงพื้นที่', '3D Simulation & Spatial Computing', '3D Simulation and Spatial Computing'),
    c('ME152', 'เขียนแบบวิศวกรรมและสร้างแบบจำลอง', 'Engineering Drawing & Modeling', 'Engineering Drawing and Modeling'),
    c('SI405', 'การจำลองภาพสามมิติแบบเวลาจริง', 'Real-time 3D Simulation', 'Real-time 3D Simulation Engineering', true),
    c('SI407', 'การประมวลผลและการรับรู้เชิงพื้นที่', 'Spatial Computing & Sensing', 'Spatial Computing and Sensing', true),
  ],
  integrator: [
    c('SI303', 'การบูรณาการระบบอัจฉริยะ', 'Intelligent Systems Integration', 'Intelligent Systems Integration'),
    c('SI304', 'ปฏิบัติการบูรณาการระบบอัจฉริยะ', 'Integration Laboratory', 'Intelligent Systems Integration Laboratory'),
    c('SI301', 'ปัญญาประดิษฐ์สำหรับนวัตกรรมดิจิทัล', 'AI for Digital Innovation', 'Artificial Intelligence for Digital Innovation'),
    c('SI401', 'สถาปัตยกรรมระบบอัจฉริยะและการบูรณาการแพลตฟอร์ม', 'Systems Architecture & Platform Integration', 'Intelligent Systems Architecture and Platform Integration', true),
    c('SI410', 'การประยุกต์ใช้การเรียนรู้ของเครื่อง', 'Applied Machine Learning', 'Applied Machine Learning Systems', true),
  ],
  platform: [
    c('SI203', 'ฐานข้อมูลและโครงสร้างพื้นฐานคลาวด์', 'Database & Cloud Infrastructure', 'Database Management and Cloud Infrastructure'),
    c('SI206', 'การพัฒนาระบบแอปพลิเคชัน', 'Application Systems Development', 'Application Systems Development'),
    c('SI306', 'ออกแบบ UI และสถาปัตยกรรมแพลตฟอร์ม', 'UI Design & Platform Architecture', 'User Interface Design and Platform Architecture'),
    c('SI309', 'ความมั่นคงปลอดภัยไซเบอร์และธรรมาภิบาลข้อมูล', 'Cyber Security & Data Governance', 'Cyber Security and Data Governance'),
    c('SI310', 'การวิเคราะห์ข้อมูลและแสดงผลด้วยภาพ', 'Data Analytics & Visualization', 'Data Analytics and Visualization'),
  ],
}

export interface Year {
  n: number
  th: string
  en: string
  courses: Course[]
}

export const JOURNEY: Year[] = [
  {
    n: 1,
    th: 'ปูพื้นฐาน',
    en: 'Foundations',
    courses: [
      c('SI101', 'เขียนโปรแกรมสำหรับระบบอัจฉริยะ', 'Programming for Intelligent Systems', 'Computer Programming for Intelligent Systems'),
      c('SI102', 'พื้นฐานระบบอัจฉริยะและนวัตกรรมดิจิทัล', 'Fundamentals of Intelligent Systems', 'Fundamentals of Intelligent Systems and Digital Innovation'),
      c('SI103', 'ระบบคอมพิวเตอร์และการสื่อสารข้อมูล', 'Computer Systems & Data Communication', 'Computer Systems and Data Communication'),
      c('MA108', 'แคลคูลัส 1–2', 'Calculus I–II', 'Calculus I and II'),
      c('PH110', 'ฟิสิกส์สมัยใหม่', 'Modern Physics', 'Modern Physics'),
    ],
  },
  {
    n: 2,
    th: 'ลงมือสร้าง',
    en: 'Build',
    courses: [
      c('EL237', 'วงจรไฟฟ้าและอิเล็กทรอนิกส์ + แล็บ', 'Circuits & Electronics + lab', 'Circuits and Electronics for Intelligent Systems (and Laboratory)'),
      c('SI201', 'การจำลองสามมิติ', '3D Simulation', '3D Simulation and Spatial Computing'),
      c('SI203', 'ฐานข้อมูลและคลาวด์', 'Database & Cloud', 'Database Management and Cloud Infrastructure'),
      c('SI204', 'โครงสร้างข้อมูลและอัลกอริทึม', 'Data Structures & Algorithms', 'Data Structures and Algorithms for Intelligent Systems'),
      c('SI205', 'ระบบอัตโนมัติและการประยุกต์ใช้ AI', 'Automated Workflows & AI', 'Automated Workflow Systems and Artificial Intelligence Applications'),
      c('SI206', 'พัฒนาแอปพลิเคชัน', 'Application Development', 'Application Systems Development'),
    ],
  },
  {
    n: 3,
    th: 'เจาะลึก 5 สายอาชีพ',
    en: 'Deep dive into 5 careers',
    courses: [
      c('SI301', 'AI สำหรับนวัตกรรมดิจิทัล', 'AI for Digital Innovation', 'Artificial Intelligence for Digital Innovation'),
      c('SI302', 'AIoT และระบบฝังตัว', 'AIoT & Embedded', 'Applied Artificial Intelligence of Things and Embedded Control Systems'),
      c('SI303', 'บูรณาการระบบอัจฉริยะ', 'Systems Integration', 'Intelligent Systems Integration'),
      c('SI305', 'ดิจิทัลทวิน', 'Digital Twin', 'Digital Twin and Simulation Systems Engineering'),
      c('SI306', 'UI และสถาปัตยกรรมแพลตฟอร์ม', 'UI & Platform Architecture', 'User Interface Design and Platform Architecture'),
      c('SI309', 'ความปลอดภัยไซเบอร์', 'Cyber Security', 'Cyber Security and Data Governance'),
      c('SI310', 'วิเคราะห์ข้อมูล', 'Data Analytics', 'Data Analytics and Visualization'),
      c('SI311', 'ทดสอบซอฟต์แวร์', 'Software Testing', 'Quality Assurance and Software Testing'),
    ],
  },
  {
    n: 4,
    th: 'โครงงานจริง หรือ สหกิจศึกษา',
    en: 'Real project or co-op',
    courses: [
      c('SI481', 'โครงงานวิศวกรรม 1–2', 'Engineering Project I–II', 'Intelligent Systems and Digital Innovation Engineering Project I and II'),
      c('SI498', 'สหกิจศึกษา 16 สัปดาห์ในสถานประกอบการ', 'Co-op: 16 weeks in a company', 'Cooperative Education in Intelligent Systems and Digital Innovation Engineering'),
      c('SI4xx', 'วิชาเลือกเฉพาะด้าน 4 วิชา', '4 specialist electives', 'Major electives (12 credits) chosen from SI401–SI415 and more', true),
    ],
  },
]
