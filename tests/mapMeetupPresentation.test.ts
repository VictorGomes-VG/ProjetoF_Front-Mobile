import { mapActionOrder, mapMarkerColor, meetupDateLabel } from "../src/utils/mapMeetupPresentation";

test("mostra detalhes primeiro para visitantes sem confirmação", () => {
  expect(mapActionOrder({})).toEqual(["details", "directions"]);
  expect(mapActionOrder({ isJoined: false, isOwner: false })).toEqual(["details", "directions"]);
});

test("prioriza a rota para participantes confirmados e anfitriões", () => {
  expect(mapActionOrder({ isJoined: true })).toEqual(["directions", "details"]);
  expect(mapActionOrder({ isOwner: true })).toEqual(["directions", "details"]);
});

test("aceita cor da categoria e mantém cor neutra sem categoria", () => {
  expect(mapMarkerColor("#A56C43")).toBe("#A56C43");
  expect(mapMarkerColor()).toBe("#FFFFFF");
  expect(mapMarkerColor("invalid")).toBe("#FFFFFF");
});

test("mostra a data no formato dia/mês, sem converter o fuso", () => {
  expect(meetupDateLabel("2027-01-04")).toBe("04/01");
  expect(meetupDateLabel("Hoje")).toBe("Hoje");
});
