import { groupMapPoints } from '../src/utils/mapClusters';

const region = { latitude: -23.55, longitude: -46.63, latitudeDelta: 0.2, longitudeDelta: 0.2 };
test('groups nearby loaded events and separates them as the map zooms in', () => {
  const points = [{ id: 'a', latitude: -23.55, longitude: -46.63 }, { id: 'b', latitude: -23.549, longitude: -46.629 }];
  expect(groupMapPoints(points, region, 400, 800)).toHaveLength(1);
  expect(groupMapPoints(points, { ...region, latitudeDelta: 0.003, longitudeDelta: 0.003 }, 400, 800)).toHaveLength(2);
});
test('keeps coincident events together and ignores invalid coordinates', () => {
  const points = [{ id: 'a', latitude: -23.55, longitude: -46.63 }, { id: 'b', latitude: -23.55, longitude: -46.63 }, { id: 'bad', latitude: 100, longitude: 0 }];
  const groups = groupMapPoints(points, region, 400, 800);
  expect(groups).toHaveLength(1);
  expect(groups[0].items.map((item) => item.id)).toEqual(['a', 'b']);
});
test('groups nearby points on opposite sides of a grid boundary', () => {
  const points = [{ id: 'a', latitude: 0.0119, longitude: 0 }, { id: 'b', latitude: 0.0121, longitude: 0 }];
  expect(groupMapPoints(points, { ...region, latitudeDelta: 0.4, longitudeDelta: 0.4 }, 400, 800)).toHaveLength(1);
});
