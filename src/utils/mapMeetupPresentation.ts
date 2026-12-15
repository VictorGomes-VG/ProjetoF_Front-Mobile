export type MapAction = "details" | "directions";

export function mapActionOrder(event: { isOwner?: boolean; isJoined?: boolean }): readonly [MapAction, MapAction] {
  return event.isOwner || event.isJoined ? ["directions", "details"] : ["details", "directions"];
}

export function mapMarkerColor(color?: string) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : "#FFFFFF";
}

export function meetupDateLabel(value: string) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return parts ? `${parts[3]}/${parts[2]}` : value;
}
