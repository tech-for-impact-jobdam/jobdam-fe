import type { ServiceData } from "./contracts";
export function seniorPoolCounts(
  items: ServiceData["orgSeniors"]["items"],
): [string, number][] {
  let writing = 0,
    unassigned = 0,
    assigned = 0;
  for (const item of items) {
    if (item.profileState !== "COMPLETE") writing++;
    else if (
      ["TYPE_1", "TYPE_2", "TYPE_3"].includes(item.participationType || "")
    )
      assigned++;
    else unassigned++;
  }
  return [
    ["전체", items.length],
    ["작성 중", writing],
    ["미지정", unassigned],
    ["지정 완료", assigned],
  ];
}
export function jobPoolCounts(
  items: ServiceData["orgJobs"]["items"],
): [string, number][] {
  return [
    ["전체 일자리", items.length],
    ...["TYPE_1", "TYPE_2", "TYPE_3"].map((code, index): [string, number] => [
      `${index + 1}유형`,
      items.filter((item) => item.jobType === code).length,
    ]),
  ];
}
