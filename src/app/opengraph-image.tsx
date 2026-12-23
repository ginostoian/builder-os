import { OG_SIZE, ogImage } from "@/lib/og-image";

export const alt = "Builder OS: stop doing work you never get paid for";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return ogImage({ label: "For UK renovation firms", title: "Stop doing work you never get paid for." });
}
