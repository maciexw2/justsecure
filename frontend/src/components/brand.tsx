import Image from "next/image";
import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return <Link href={href} className="brand">
    <Image src="/icon.png" alt="" width={38} height={38} unoptimized />
    <span>JustSecure</span>
  </Link>;
}
