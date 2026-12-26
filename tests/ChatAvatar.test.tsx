import { act, create, type ReactTestInstance } from "react-test-renderer";
import { Image } from "react-native";
import ChatAvatar from "../app/components/ChatAvatar";

jest.mock("../app/services/friendZoneApi", () => ({ mediaUrl: (id: string) => `https://example.test/api/media/${id}` }));
const imageType = Image as unknown as Parameters<ReactTestInstance["findByType"]>[0];

test("exibe foto apenas na conversa individual e usa alternativa se a imagem falhar", async () => {
  let screen!: ReturnType<typeof create>;
  await act(async () => { screen = create(<ChatAvatar isEvent={false} photoId="photo-1" />); });
  expect(screen.root.findByType(imageType).props.source.uri).toBe("https://example.test/api/media/photo-1");
  await act(async () => screen.root.findByType(imageType).props.onError());
  expect(screen.root.findAllByType(imageType)).toHaveLength(0);
  await act(async () => screen.update(<ChatAvatar isEvent={false} photoId="photo-2" />));
  expect(screen.root.findByType(imageType).props.source.uri).toBe("https://example.test/api/media/photo-2");
  await act(async () => screen.update(<ChatAvatar isEvent photoId="photo-2" />));
  expect(screen.root.findAllByType(imageType)).toHaveLength(0);
  await act(async () => screen.unmount());
});
