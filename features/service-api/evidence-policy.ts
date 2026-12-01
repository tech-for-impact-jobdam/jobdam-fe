export const MAX_EVIDENCE_SIZE = 10 * 1024 * 1024;
export const EVIDENCE_TYPES = ["LICENSE", "EDUCATION", "CAREER"] as const;
export function evidenceError(
  file: { size: number; name: string },
  docType: string,
) {
  if (!(EVIDENCE_TYPES as readonly string[]).includes(docType))
    return "서류 종류를 선택해 주세요.";
  if (!file.size || file.size > MAX_EVIDENCE_SIZE)
    return "10MB 이하의 사진을 선택해 주세요.";
  if (!/\.(jpe?g|png|webp|heic)$/i.test(file.name))
    return "JPG·PNG·WEBP·HEIC 사진을 선택해 주세요.";
  return "";
}
