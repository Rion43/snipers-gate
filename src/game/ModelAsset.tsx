import React, { useMemo } from 'react';
import * as THREE from 'three';
import { useGLTF } from '@react-three/drei';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const MODEL_PATHS = {
  humanRunner: '/models/HumanRunner.glb',
  humanRunner2: '/models/HumanRunner2.glb',
  humanRunner3: '/models/HumanRunner3.glb',
  swatSniper: '/models/SwatSniper.glb',
  sniperRifle: '/models/SniperRifle.glb',
  crate: '/models/Crate.glb',
  container: '/models/Container.glb',
  barrel: '/models/Barrel.glb',
  rock: '/models/Rock.glb',
  medkit: '/models/Medkit.glb',
  grenade: '/models/Grenade.glb',
  building1: '/models/Building1.glb',
  building2: '/models/Building2.glb',
  building3: '/models/Building3.glb',
  // Toy Room CC0 3D models
  toyBear: '/models/toys/bear.glb',
  toyFiretruck: '/models/toys/firetruck.glb',
  toyRacecar: '/models/toys/racecar.glb',
  toyBedBunk: '/models/toys/bedBunk.glb',
  toyBookcase: '/models/toys/bookcaseOpen.glb',
  toyBooks: '/models/toys/books.glb',
  toyLamp: '/models/toys/lampFloor.glb',
  toyPanda: '/models/toys/panda.glb',
  toyBunny: '/models/toys/bunny.glb',
  toyTrainEngine: '/models/toys/train_engine.glb',
  toyTrainCar1: '/models/toys/train_car1.glb',
  toyTrainCar2: '/models/toys/train_car2.glb',
  // Kitchen Counter CC0 3D models
  kitCoffeeMachine: '/models/kitchen/coffee_machine.glb',
  kitMicrowave: '/models/kitchen/microwave.glb',
  kitFridge: '/models/kitchen/fridge.glb',
  kitBlender: '/models/kitchen/blender.glb',
  kitCabinetUpper: '/models/kitchen/cabinet_upper.glb',
  kitCupCoffee: '/models/kitchen/cup_coffee.glb',
  kitMug: '/models/kitchen/mug.glb',
  kitCarton: '/models/kitchen/carton.glb',
  kitBread: '/models/kitchen/bread.glb',
  kitCroissant: '/models/kitchen/croissant.glb',
  kitChocolate: '/models/kitchen/chocolate.glb',
  kitCookie: '/models/kitchen/cookie.glb',
  kitBowlCereal: '/models/kitchen/bowl_cereal.glb',
  kitApple: '/models/kitchen/apple.glb',
  kitBanana: '/models/kitchen/banana.glb',
  kitOrange: '/models/kitchen/orange.glb',
  kitPot: '/models/kitchen/pot.glb',
  kitKetchup: '/models/kitchen/ketchup.glb',
  kitMustard: '/models/kitchen/mustard.glb',
  kitPepperMill: '/models/kitchen/pepper_mill.glb',
  kitPeanutButter: '/models/kitchen/peanut_butter.glb',
  kitPlate: '/models/kitchen/plate.glb',
  kitSpoon: '/models/kitchen/spoon.glb',
  kitFork: '/models/kitchen/fork.glb',
  kitCake: '/models/kitchen/cake.glb',
  // KayKit Restaurant Bits CC0 hand-painted textured kitchen models
  kkFridgeDecorated: '/models/kitchen/kaykit/fridge_A_decorated.gltf',
  kkStoveDecorated: '/models/kitchen/kaykit/stove_multi_decorated.gltf',
  kkOven: '/models/kitchen/kaykit/oven.gltf',
  kkExtractorHood: '/models/kitchen/kaykit/extractorhood.gltf',
  kkCabinet: '/models/kitchen/kaykit/kitchencabinet.gltf',
  kkDishrack: '/models/kitchen/kaykit/dishrack_plates.gltf',
  kkCuttingBoard: '/models/kitchen/kaykit/cuttingboard.gltf',
  kkKnife: '/models/kitchen/kaykit/knife.gltf',
  kkPotStew: '/models/kitchen/kaykit/pot_A_stew.gltf',
  kkPotLarge: '/models/kitchen/kaykit/pot_large.gltf',
  kkPan: '/models/kitchen/kaykit/pan_A.gltf',
  kkPaperTowel: '/models/kitchen/kaykit/papertowel.gltf',
  kkShelfDecorated: '/models/kitchen/kaykit/shelf_papertowel_decorated.gltf',
  kkCrateTomatoes: '/models/kitchen/kaykit/crate_tomatoes.gltf',
  kkCrateCarrots: '/models/kitchen/kaykit/crate_carrots.gltf',
  kkCrateCheese: '/models/kitchen/kaykit/crate_cheese.gltf',
  kkCrateBuns: '/models/kitchen/kaykit/crate_buns.gltf',
  kkJarA: '/models/kitchen/kaykit/jar_A_large.gltf',
  kkJarB: '/models/kitchen/kaykit/jar_B_large.gltf',
  kkJarC: '/models/kitchen/kaykit/jar_C_large.gltf',
  kkKetchup: '/models/kitchen/kaykit/ketchup.gltf',
  kkMustard: '/models/kitchen/kaykit/mustard.gltf',
  kkBurger: '/models/kitchen/kaykit/food_burger.gltf',
  kkDinner: '/models/kitchen/kaykit/food_dinner.gltf',
  kkTableRound: '/models/kitchen/kaykit/table_round_A_small.gltf',
  // Candy Land CC0 3D models (Kenney Food Kit)
  candyLollypop: '/models/candy/lollypop.glb',
  candyDonutSprinkles: '/models/candy/donut-sprinkles.glb',
  candyDonutChoco: '/models/candy/donut-chocolate.glb',
  candyCupcake: '/models/candy/cupcake.glb',
  candyIceCream: '/models/candy/ice-cream.glb',
  candySundae: '/models/candy/sundae.glb',
  candyPopsicle: '/models/candy/popsicle.glb',
  candyBar: '/models/candy/candy-bar.glb',
  candyWaffle: '/models/candy/waffle.glb',
  candyCake: '/models/candy/cake-birthday.glb',
  candySodaCan: '/models/candy/soda-can.glb',
  candySodaBottle: '/models/candy/soda-bottle.glb',
  candyParkEntrance: '/models/candy/park-entrance.glb',
  candyRideEntrance: '/models/candy/ride-entrance.glb',
  candyStallFood: '/models/candy/stall-food.glb',
  candyStallDrinks: '/models/candy/stall-drinks.glb',
  candyCoasterLoop: '/models/candy/coaster-loop.glb',
  candyCoasterTrain: '/models/candy/coaster-train.glb',
  candyBench: '/models/candy/bench.glb',
  candyCastleTower: '/models/candy/castle-tower.glb',
  candyFlagBanner: '/models/candy/flag-banner.glb',
  candyCaneRed: '/models/candy/candy-cane-red.glb',
  candyCaneGreen: '/models/candy/candy-cane-green.glb',
  candyGingerMan: '/models/candy/gingerbread-man.glb',
  candyGingerWoman: '/models/candy/gingerbread-woman.glb',
  candyGiftCube: '/models/candy/gift-cube.glb',
  candyGiftRect: '/models/candy/gift-rect.glb',
  candyGiftRound: '/models/candy/gift-round.glb',
  candyBakeryDisplay: '/models/candy/bakery-display.glb',
  candyShelf: '/models/candy/candy-shelf.glb',
  // Pool Party CC0 3D models (Kenney Suburban/Furniture/Watercraft/Fantasy/Pirate/Survival/Market)
  poolPalmStraight: '/models/pool/palm-detailed-straight.glb',
  poolPalmBend: '/models/pool/palm-detailed-bend.glb',
  poolBarrel: '/models/pool/barrel.glb',
  poolCrate: '/models/pool/crate.glb',
  poolVillaA: '/models/pool/villa-a.glb',
  poolVillaD: '/models/pool/villa-d.glb',
  poolVillaG: '/models/pool/villa-g.glb',
  poolFence: '/models/pool/fence.glb',
  poolLounger: '/models/pool/lounger.glb',
  poolPlant: '/models/pool/plant.glb',
  poolTableRound: '/models/pool/table-round.glb',
  poolSpeaker: '/models/pool/speaker.glb',
  poolBoatSail: '/models/pool/boat-sail.glb',
  poolBoatSpeed: '/models/pool/boat-speed.glb',
  poolBuoyFlag: '/models/pool/buoy-flag.glb',
  poolFountain: '/models/pool/fountain.glb',
  poolHedge: '/models/pool/hedge.glb',
  poolParasolA: '/models/pool/parasol-a.glb',
  poolParasolB: '/models/pool/parasol-b.glb',
  poolCabanaTent: '/models/pool/cabana-tent.glb',
  poolCabanaCanopy: '/models/pool/cabana-canopy.glb',
  poolSandcastleGate: '/models/pool/sandcastle-gate.glb',
  poolSandcastleWall: '/models/pool/sandcastle-wall.glb',
  poolBeachChest: '/models/pool/beach-chest.glb',
  poolDrinkCrate: '/models/pool/drink-crate.glb',
  poolSandBucket: '/models/pool/sand-bucket.glb',
  poolCanoe: '/models/pool/canoe.glb',
  poolIceFreezer: '/models/pool/ice-freezer.glb',
  poolFruitStand: '/models/pool/fruit-stand.glb',
  // Sumo Stadium & Color Drop TV Studio CC0 3D models
  arenaColumn: '/models/arena/column.glb',
  arenaBanner: '/models/arena/banner.glb',
  arenaTrophy: '/models/arena/trophy.glb',
  arenaStairs: '/models/arena/stairs.glb',
  arenaWall: '/models/arena/wall.glb',
  arenaStatue: '/models/arena/statue.glb',
} as const;

// Preload core local CC0 / Mixamo GLB assets
[
  MODEL_PATHS.humanRunner,
  MODEL_PATHS.humanRunner2,
  MODEL_PATHS.humanRunner3,
  MODEL_PATHS.swatSniper,
  MODEL_PATHS.sniperRifle,
  MODEL_PATHS.crate,
  MODEL_PATHS.barrel,
  MODEL_PATHS.medkit,
  MODEL_PATHS.grenade,
  MODEL_PATHS.building1,
  MODEL_PATHS.building2,
  MODEL_PATHS.building3,
].forEach((path) => {
  useGLTF.preload(path);
});

// Ensure smooth linear mipmapped filtering without redundant GPU texture re-uploads
export function applyRetroMaterialFilter(mat: THREE.Material) {
  const std = mat as THREE.MeshStandardMaterial;
  if (std.map && !std.map.userData.__filtered) {
    std.map.userData.__filtered = true;
    std.map.magFilter = THREE.LinearFilter;
    std.map.minFilter = THREE.LinearMipmapLinearFilter;
    std.map.generateMipmaps = true;
    std.map.anisotropy = 8;
    std.map.needsUpdate = true;
  }
  if (std.roughnessMap && !std.roughnessMap.userData.__filtered) {
    std.roughnessMap.userData.__filtered = true;
    std.roughnessMap.magFilter = THREE.LinearFilter;
    std.roughnessMap.minFilter = THREE.LinearMipmapLinearFilter;
    std.roughnessMap.generateMipmaps = true;
    std.roughnessMap.needsUpdate = true;
  }
}

interface NormalizedModelProps {
  url: string;
  targetSize?: [number, number, number];
  uniformHeight?: number;
  fitBox?: [number, number, number];
  groundAligned?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
  tint?: string;
  emissive?: string;
  emissiveIntensity?: number;
  userData?: Record<string, unknown>;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export const NormalizedModel: React.FC<NormalizedModelProps> = ({
  url,
  targetSize,
  uniformHeight,
  fitBox,
  groundAligned = false,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  tint,
  emissive,
  emissiveIntensity = 0,
  userData,
  castShadow = true,
  receiveShadow = true,
}) => {
  const { scene } = useGLTF(url);

  const cloned = useMemo(() => {
    // ALWAYS use SkeletonUtils.clone so GLBs containing SkinnedMeshes (like Tank.glb / Tank2.glb)
    // keep their hull, tracks, and turret properly bound together instead of detaching at origin!
    const root = cloneSkeleton(scene);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const sx = size.x > 0.0001 ? size.x : 1;
    const sy = size.y > 0.0001 ? size.y : 1;
    const sz = size.z > 0.0001 ? size.z : 1;

    const wrapper = new THREE.Group();

    if (fitBox) {
      // Uniformly scale to fit cleanly inside fitBox without stretching or distorting proportions
      const s = Math.min(fitBox[0] / sx, fitBox[1] / sy, fitBox[2] / sz);
      root.scale.setScalar(s);
      root.position.set(
        -center.x * s,
        groundAligned ? -box.min.y * s : -center.y * s,
        -center.z * s
      );
    } else if (targetSize) {
      root.scale.set(targetSize[0] / sx, targetSize[1] / sy, targetSize[2] / sz);
      root.position.set(
        (-center.x * targetSize[0]) / sx,
        groundAligned ? (-box.min.y * targetSize[1]) / sy : (-center.y * targetSize[1]) / sy,
        (-center.z * targetSize[2]) / sz
      );
    } else if (uniformHeight) {
      const s = uniformHeight / sy;
      root.scale.setScalar(s);
      root.position.set(-center.x * s, -box.min.y * s, -center.z * s);
    }

    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
        // Disable frustum culling on normalized/offset GLB meshes so scaled props NEVER pop at screen edges!
        mesh.frustumCulled = false;
        if (userData) {
          mesh.userData = { ...mesh.userData, ...userData };
        }
        const origMat = mesh.material as THREE.MeshStandardMaterial;
        const mat = origMat.clone();
        applyRetroMaterialFilter(mat);
        if (url === MODEL_PATHS.sniperRifle) {
          const lum = (mat.color.r + mat.color.g + mat.color.b) / 3;
          if (lum < 0.25) {
            mat.metalness = 0.84;
            mat.roughness = 0.32;
          } else {
            mat.metalness = 0.2;
            mat.roughness = 0.54;
          }
        }
        if (tint) mat.color.multiply(new THREE.Color(tint));
        if (emissive) {
          mat.emissive = new THREE.Color(emissive);
          mat.emissiveIntensity = emissiveIntensity;
        }
        mesh.material = mat;
      }
    });

    wrapper.add(root);
    return wrapper;
  }, [
    scene,
    targetSize?.[0],
    targetSize?.[1],
    targetSize?.[2],
    fitBox?.[0],
    fitBox?.[1],
    fitBox?.[2],
    uniformHeight,
    groundAligned,
    tint,
    emissive,
    emissiveIntensity,
  ]);

  return <primitive object={cloned} position={position} rotation={rotation} />;
};
