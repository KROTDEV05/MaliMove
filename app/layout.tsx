import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title: 'MaliMove • ผู้ช่วยกายภาพบำบัด',
  description: 'ขยับไปกับน้องมะลิ ฝึกกายภาพพร้อมภาพสาธิต เสียงแนะนำ และการนับครั้งผ่านกล้อง',
  icons: {icon: '/favicon.svg'}
}
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="th"><body>{children}</body></html>
}
