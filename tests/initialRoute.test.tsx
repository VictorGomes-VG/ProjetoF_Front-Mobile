import { Redirect } from "expo-router";
import Index from "../app/index";

test("the root route sends the user to the protected map", () => {
  const route = Index();
  expect(route.type).toBe(Redirect);
  expect(route.props.href).toBe("/tabs/buscar");
});
