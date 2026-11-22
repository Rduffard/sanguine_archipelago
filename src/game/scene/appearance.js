import { sceneGeometry } from './geometry.js';

export const facings = Object.freeze(['South', 'Southwest', 'West', 'Northwest', 'North', 'Northeast', 'East', 'Southeast']);

export const defaultAppearance = Object.freeze({
  body: 'humanoid', lineageId: null, hair: 'short', clothing: 'coat', equipment: null,
  skinColor: '#ba805f', hairColor: '#302429', clothingColor: '#77373d',
  animalFormId: null, disguise: null,
});

const lineageStyles = {
  fishmen: { body: 'finned', hair: 'none', skinColor: '#47878b', clothingColor: '#82483d' },
  stoneborn: { body: 'broad', skinColor: '#9c7768', clothingColor: '#4b6470' },
  'fey-touched': { body: 'pointed', hair: 'long', hairColor: '#b29a67', clothingColor: '#476b56' },
  beastshifters: { hair: 'long', clothingColor: '#746046' },
  changelings: { hairColor: '#b3afb4', clothingColor: '#514356' },
};

// Appearance fields are display-only. The renderer resolves layers in this order.
export function appearanceLayers(descriptor = {}) {
  const features = { ...descriptor, ...descriptor?.disguise };
  const appearance = { ...defaultAppearance, ...lineageStyles[features.lineageId], ...features };
  if (appearance.animalFormId) return [{ kind: 'animal', id: appearance.animalFormId }];
  return [
    { kind: 'body', id: appearance.body, color: appearance.skinColor, lineageId: appearance.lineageId },
    { kind: 'hair', id: appearance.hair === 'none' ? null : appearance.hair, color: appearance.hairColor },
    { kind: 'clothing', id: appearance.clothing, color: appearance.clothingColor },
    { kind: 'equipment', id: appearance.equipment },
  ].filter(layer => layer.id);
}

export function buildAppearance(three) {
  const scene = new three.Scene();
  const camera = new three.OrthographicCamera(-2, 2, 2, -2, 0.1, 30);
  camera.position.set(4, 3.84, 4);
  camera.lookAt(0, 1.45, 0);
  const { mesh, material, box } = sceneGeometry(three);
  scene.add(new three.HemisphereLight(0xd4edff, 0xbf845d, 2));
  const light = new three.DirectionalLight(0xffce9a, 2);
  light.position.set(3, 5, 1);
  scene.add(light);
  mesh(scene, new three.CylinderGeometry(0.95, 1.02, 0.14, 8), material(0x52403e), 0, -0.07, 0);
  const figure = new three.Group();
  scene.add(figure);
  const skin = material(defaultAppearance.skinColor);
  const coat = material(defaultAppearance.clothingColor);
  const hair = material(defaultAppearance.hairColor);
  const boot = material(0x252633);
  const lining = material(0xd9c4a5);
  const metal = material(0xc88d48, { metalness: 0.25 });
  const eye = material(0x21171c);
  const humanoid = new three.Group(), animal = new three.Group();
  figure.add(humanoid, animal);
  for (const side of [-1, 1]) {
    box(humanoid, coat, side * 0.4, 1.47, 0, 0.21, 0.62, 0.26).rotation.z = side * 0.08;
    box(humanoid, lining, side * 0.42, 1.185, 0.018, 0.205, 0.075, 0.265);
    box(humanoid, skin, side * 0.41, 1.08, 0.02, 0.17, 0.2, 0.21);
    box(humanoid, boot, side * 0.146, 0.51, 0, 0.24, 0.87, 0.27);
    box(humanoid, boot, side * 0.146, 0.11, 0.06, 0.25, 0.22, 0.37);
  }
  mesh(humanoid, new three.CylinderGeometry(0.32, 0.43, 0.94, 6), coat, 0, 1.36, 0);
  const shirt = box(humanoid, lining, 0, 1.61, 0.275, 0.13, 0.38, 0.085);
  shirt.rotation.x = 0.16;
  for (const side of [-1, 1]) {
    box(humanoid, coat, side * 0.11, 1.705, 0.25, 0.11, 0.3, 0.13).rotation.z = side * 0.28;
    box(humanoid, metal, side * 0.18, 1.74, 0.313, 0.05, 0.07, 0.03);
  }
  box(humanoid, boot, 0, 1.17, 0.01, 0.64, 0.12, 0.65);
  box(humanoid, metal, 0, 1.17, 0.33, 0.12, 0.12, 0.06);
  box(humanoid, boot, 0.1, 1.5, 0.31, 0.095, 0.58, 0.035).rotation.z = -0.58;
  mesh(humanoid, new three.IcosahedronGeometry(0.31, 1), skin, 0, 2.04, 0);
  box(humanoid, skin, 0, 2.005, 0.285, 0.09, 0.1, 0.1);
  const hairCap = mesh(humanoid, new three.SphereGeometry(0.324, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.53),
    hair, 0, 2.09, 0);
  const longHair = box(humanoid, hair, 0, 1.98, -0.195, 0.43, 0.45, 0.21);
  const earShapes = { finned: [], pointed: [] };
  for (const side of [-1, 1]) {
    box(humanoid, eye, side * 0.102, 2.07, 0.282, 0.065, 0.036, 0.017);
    box(humanoid, skin, side * 0.29, 2.026, 0, 0.085, 0.12, 0.11);
    const fin = mesh(humanoid, new three.ConeGeometry(0.15, 0.39, 3), skin, side * 0.31, 2.015, 0);
    fin.rotation.z = -side * 1.15;
    earShapes.finned.push(fin);
    const point = mesh(humanoid, new three.ConeGeometry(0.061, 0.25, 4), skin, side * 0.305, 2.09, 0);
    point.rotation.z = -side * 0.54;
    earShapes.pointed.push(point);
  }
  const gear = box(humanoid, boot, 0.36, 0.94, 0.12, 0.084, 0.54, 0.13);
  gear.rotation.z = -0.21;

  box(animal, coat, 0, 0.49, 0, 0.43, 0.42, 0.82);
  box(animal, coat, 0, 0.67, 0.46, 0.32, 0.32, 0.33);
  box(animal, boot, 0, 0.58, 0.67, 0.25, 0.16, 0.21);
  for (const x of [-0.14, 0.14]) {
    for (const z of [-0.28, 0.28]) box(animal, boot, x, 0.22, z, 0.1, 0.44, 0.12);
    mesh(animal, new three.ConeGeometry(0.08, 0.24, 3), coat, x, 0.9, 0.44);
  }
  box(animal, coat, 0, 0.55, -0.6, 0.13, 0.15, 0.45).rotation.x = 0.28;

  return {
    scene, camera,
    resize(aspect) {
      const width = Math.max(1.36, 1.62 * aspect);
      const height = width / Math.max(0.1, aspect);
      Object.assign(camera, { left: -width, right: width, top: height, bottom: -height });
      camera.updateProjectionMatrix();
    },
    update({ appearance, facing } = {}) {
      const layers = appearanceLayers(appearance);
      animal.visible = layers[0]?.kind === 'animal';
      humanoid.visible = !animal.visible;
      figure.rotation.y = Math.PI / 4 - Math.max(0, facings.indexOf(facing)) * Math.PI / 4;
      const bodyLayer = layers.find(layer => layer.kind === 'body');
      const hairLayer = layers.find(layer => layer.kind === 'hair');
      const clothingLayer = layers.find(layer => layer.kind === 'clothing');
      skin.color.set(bodyLayer?.color ?? defaultAppearance.skinColor);
      coat.color.set(clothingLayer?.color ?? defaultAppearance.clothingColor);
      hair.color.set(hairLayer?.color ?? defaultAppearance.hairColor);
      hairCap.visible = Boolean(hairLayer);
      longHair.visible = hairLayer?.id === 'long';
      const broad = bodyLayer?.id === 'broad';
      humanoid.scale.set(broad ? 1.15 : 1, broad ? 0.94 : 1, 1);
      for (const [shape, ears] of Object.entries(earShapes)) {
        for (const ear of ears) ear.visible = bodyLayer?.id === shape;
      }
      gear.visible = layers.some(layer => layer.kind === 'equipment');
    },
  };
}
