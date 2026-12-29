import { OG_SIZE, ogImage } from "@/lib/og-image";
import { SHARE_IMAGE_ALT } from "@/lib/seo";

export const alt = SHARE_IMAGE_ALT;
export const size = OG_SIZE;
export const contentType = "image/png";

export default function OpengraphImage() {
  return ogImage({ label: "Job software for UK builders", title: "Get paid for all the work you do." });
}
