import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const { CONSTRUCTION_PIECES, checkConstructionPlacement, constructionKindFromId, constructionRefund, createConstructionBlock, constructionCollisionParts, damageConstruction, refreshConstructionConnections, repairConstruction, repairConstructionComponent, removeConstructionComponent, replaceConstructionComponent, advanceConstructionStability } =
    await server.ssrLoadModule('/src/sim/construction.ts');
  const { buildBlockVisual, highlightConstructionComponent } = await server.ssrLoadModule('/src/client/worldView.ts');
  const { buildStaticColliders } = await server.ssrLoadModule('/src/sim/collision.ts');
const world = {
    bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 },
    blocks: [], vehicles: [],
  };
  const player = { x: 0, z: 0 };
  const wall = createConstructionBlock('player-build:timber-wall:1:1', 'timber-wall', 0, 4, 0);

  assert.equal(wall.w, 2.5);
  assert.equal(wall.h, 2.4);
  assert.equal(wall.solid, true);
  assert.deepEqual(checkConstructionPlacement(world, wall, player), { ok: true });

  world.blocks.push(wall);
  const overlapping = createConstructionBlock('player-build:timber-post:1:2', 'timber-post', 0.2, 4, 0);
  assert.equal(checkConstructionPlacement(world, overlapping, player).ok, false);

  const outside = createConstructionBlock('player-build:timber-wall:1:3', 'timber-wall', 19.5, 0, 0);
  assert.equal(checkConstructionPlacement(world, outside, player).ok, false);

  const tooClose = createConstructionBlock('player-build:timber-post:1:4', 'timber-post', 0.5, 0, 0);
  assert.equal(checkConstructionPlacement(world, tooClose, player).ok, false);

  const floor = createConstructionBlock('player-build:timber-floor:1:5', 'timber-floor', 5, 5, 0);
  assert.equal(floor.solid, false, 'floor panels should not block walking');
  assert.equal(constructionKindFromId(wall.id), 'timber-wall');
  assert.equal(constructionKindFromId('old-world-wall'), undefined);
  assert.deepEqual(constructionRefund('timber-wall'), { material: 'timber', amount: 1 });
  assert.equal(CONSTRUCTION_PIECES['scrap-panel'].cost, 3);

  // Rotated footprints must be checked using their actual orientation, not an axis-aligned radius.
  const rotatedWorld = { ...world, blocks: [] };
  const rotatedWall = createConstructionBlock('player-build:timber-wall:1:6', 'timber-wall', 8, 8, Math.PI / 2);
  assert.equal(checkConstructionPlacement(rotatedWorld, rotatedWall, player).ok, true);
  rotatedWorld.blocks.push(rotatedWall);
  const clearBeside = createConstructionBlock('player-build:timber-wall:1:7', 'timber-wall', 8, 10.9, Math.PI / 2);
  assert.equal(checkConstructionPlacement(rotatedWorld, clearBeside, player).ok, true);

  // Attached pieces inherit support through the structural connection graph.
  const base = createConstructionBlock('player-build:timber-wall:1:8', 'timber-wall', 0, 8, 0);
  const neighbour = createConstructionBlock('player-build:timber-wall:1:9', 'timber-wall', 2.58, 8, 0);
  neighbour.y = 1.2;
  const upper = createConstructionBlock('player-build:scrap-panel:1:10', 'scrap-panel', 0, 8, 0);
  upper.y = 2.4;
  const floating = createConstructionBlock('player-build:timber-post:1:11', 'timber-post', 8, 8, 0);
  floating.y = 3;
  const structure = [base, neighbour, upper, floating];
  refreshConstructionConnections(structure);
  assert.deepEqual(base.construction?.connections, [upper.id, neighbour.id]);
  assert.equal(base.construction?.supported, true);
  assert.equal(neighbour.construction?.supported, true);
  assert.equal(upper.construction?.supported, true);
  assert.ok(base.construction?.memberConnections?.frame?.includes(`${upper.id}:sheet`), 'wall frames should join to panel sheets');
  assert.ok(base.construction?.memberConnections?.fixings?.includes(`${upper.id}:mounts`), 'wall fixings should join to panel mounts');
  assert.equal(base.construction?.joints?.find((joint) => joint.otherId === upper.id)?.type, 'resting', 'overlapping stacked pieces should form a bearing joint');
  assert.equal(base.construction?.joints?.find((joint) => joint.otherId === neighbour.id)?.type, 'nailed', 'side-by-side timber walls should use a nailed joint');
  assert.equal(upper.construction?.joints?.find((joint) => joint.otherId === base.id)?.strength, 35, 'resting joints should expose their gameplay strength rating');
  assert.equal(floating.construction?.supported, false);

  // Attachment requires real connection members and fasteners, not just nearby footprints.
  const jointBase = createConstructionBlock('player-build:timber-wall:1:20', 'timber-wall', -8, 8, 0);
  const jointUpper = createConstructionBlock('player-build:timber-wall:1:21', 'timber-wall', -5.42, 8, 0);
  jointUpper.y = 1.2;
  const jointTest = [jointBase, jointUpper];
  refreshConstructionConnections(jointTest);
  assert.equal(jointUpper.construction?.supported, true, 'an intact fastened wall joint should transfer support');
  assert.ok(jointBase.construction?.connections.includes(jointUpper.id));
  assert.ok(jointBase.construction?.memberConnections?.frame?.includes(`${jointUpper.id}:frame`), 'the frame should record its specific frame-to-frame joint');
  assert.ok(jointBase.construction?.memberConnections?.fixings?.includes(`${jointUpper.id}:fixings`), 'the fasteners should record their own joint');
  assert.equal(jointBase.construction?.joints?.[0]?.type, 'nailed');
  assert.equal(jointBase.construction?.joints?.[0]?.condition, 100);
  removeConstructionComponent(jointBase, 'fixings');
  refreshConstructionConnections(jointTest);
  assert.ok(!jointBase.construction?.connections.includes(jointUpper.id), 'missing fixings should break the structural joint');
  assert.deepEqual(jointBase.construction?.memberConnections?.fixings ?? [], [], 'removed fasteners must have no member-level connections');
  assert.equal(jointUpper.construction?.supported, false, 'an elevated piece must lose support when its only joint is unfastened');
  replaceConstructionComponent(jointBase, 'fixings');
  refreshConstructionConnections(jointTest);
  assert.equal(jointUpper.construction?.supported, true, 'replacing the fixings should restore the load path');
  damageConstruction(jointBase, 50, 'fixings');
  refreshConstructionConnections(jointTest);
  const wornJoint = jointBase.construction?.joints?.find((joint) => joint.otherId === jointUpper.id);
  assert.equal(wornJoint?.condition, 50, 'joint condition should follow its weakest attached member');
  assert.equal(wornJoint?.strength, 30, 'joint gameplay rating should scale with fastener condition');
  damageConstruction(jointBase, 40, 'fixings');
  refreshConstructionConnections(jointTest);
  assert.equal(jointBase.construction?.joints?.length, 0, 'a critically degraded fastener should remove the joint');

  // A joint can remain physically connected yet become too weak to carry a supported load path.
  const bearingBase = createConstructionBlock('player-build:timber-wall:bearing:1', 'timber-wall', 12, 8, 0);
  const bearingUpper = createConstructionBlock('player-build:timber-wall:bearing:2', 'timber-wall', 12, 8, 0);
  bearingUpper.y = 2.4;
  const bearingTest = [bearingBase, bearingUpper];
  refreshConstructionConnections(bearingTest);
  assert.equal(bearingUpper.construction?.supported, true);
  assert.equal(bearingBase.construction?.joints?.[0]?.type, 'resting');
  damageConstruction(bearingBase, 50, 'fixings');
  refreshConstructionConnections(bearingTest);
  const weakBearing = bearingBase.construction?.joints?.find((joint) => joint.otherId === bearingUpper.id);
  assert.equal(weakBearing?.strength, 18);
  assert.equal(weakBearing?.loadBearing, false);
  assert.ok(bearingBase.construction?.connections.includes(bearingUpper.id), 'a weak but intact joint remains physically connected');
  assert.equal(bearingUpper.construction?.supported, false, 'a joint below the carrying threshold must stop transferring support');
  repairConstructionComponent(bearingBase, 'fixings');
  refreshConstructionConnections(bearingTest);
  assert.equal(bearingBase.construction?.joints?.[0]?.strength, 26);
  assert.equal(bearingBase.construction?.joints?.[0]?.loadBearing, true);
  assert.equal(bearingUpper.construction?.supported, true, 'repairing the joint above its carrying threshold restores support');

  // Accumulated supported structure weight can overload an otherwise healthy joint.
  const loadedStack = [createConstructionBlock('player-build:timber-wall:load:0', 'timber-wall', 16, 8, 0)];
  for (let level = 1; level <= 18; level++) {
    const piece = createConstructionBlock('player-build:timber-wall:load:' + level, 'timber-wall', 16, 8, 0);
    piece.y = level * 2.4;
    loadedStack.push(piece);
  }
  refreshConstructionConnections(loadedStack);
  const overloadedJoint = loadedStack[0]?.construction?.joints?.[0];
  assert.equal(overloadedJoint?.strength, 35);
  assert.equal(overloadedJoint?.loadDemand, 36, 'the lowest joint should carry the accumulated load of all upper wall pieces');
  assert.equal(overloadedJoint?.overloaded, true);
  assert.equal(loadedStack[1]?.construction?.supported, false, 'overload should remove support from the dependent branch');
  loadedStack.pop();
  refreshConstructionConnections(loadedStack);
  assert.equal(loadedStack[0]?.construction?.joints?.[0]?.loadDemand, 34);
  assert.equal(loadedStack[0]?.construction?.joints?.[0]?.overloaded, false);
  assert.equal(loadedStack[1]?.construction?.supported, true, 'removing excess structure should restore support');

  // A wide floor can transfer its load through two independent foundations.
  const leftSupport = createConstructionBlock('player-build:timber-wall:shared:left', 'timber-wall', 24, 8, 0);
  const rightSupport = createConstructionBlock('player-build:timber-wall:shared:right', 'timber-wall', 25.4, 8, 0);
  const sharedFloor = createConstructionBlock('player-build:timber-floor:shared:deck', 'timber-floor', 24.7, 8, 0);
  sharedFloor.y = 2.4;
  const sharedSupportTest = [leftSupport, rightSupport, sharedFloor];
  refreshConstructionConnections(sharedSupportTest);
  const leftBearing = leftSupport.construction?.joints?.find((joint) => joint.otherId === sharedFloor.id);
  const rightBearing = rightSupport.construction?.joints?.find((joint) => joint.otherId === sharedFloor.id);
  assert.equal(sharedFloor.construction?.supported, true, 'a deck should remain supported by two foundations');
  assert.ok(leftBearing && rightBearing, 'the deck should form a bearing joint with each foundation');
  assert.equal(leftBearing.loadDemand, 1.5, 'the deck load should be split evenly across the first foundation');
  assert.equal(rightBearing.loadDemand, 1.5, 'the deck load should be split evenly across the second foundation');
  assert.equal(leftBearing.overloaded, false);
  assert.equal(rightBearing.overloaded, false);

  // A badly damaged foundation stops carrying support; repair restores the support chain.
  assert.equal(damageConstruction(base, 90), 10);
  refreshConstructionConnections(structure);
  assert.equal(base.construction?.supported, false);
  assert.equal(neighbour.construction?.supported, false);
  assert.equal(upper.construction?.supported, false);
  const repaired = repairConstruction(base);
  assert.deepEqual(repaired, { ok: true, material: 'timber', condition: 35 });
  refreshConstructionConnections(structure);
  assert.equal(base.construction?.supported, true);
  assert.equal(neighbour.construction?.supported, true);
  assert.equal(upper.construction?.supported, true);
  assert.deepEqual(repairConstruction(base), { ok: true, material: 'timber', condition: 60 });

  // Subcomponents retain independent condition and their own repair material.
  const detailedWall = createConstructionBlock('player-build:timber-wall:1:12', 'timber-wall', 12, 8, 0);
  assert.deepEqual(detailedWall.construction?.components?.map(({ id, condition }) => [id, condition]), [
    ['frame', 100], ['cladding', 100], ['fixings', 100],
  ]);
  assert.equal(damageConstruction(detailedWall, 60, 'fixings'), 40);
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'frame')?.condition, 100);
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'fixings')?.condition, 40);
  assert.deepEqual(repairConstructionComponent(detailedWall, 'fixings'), { ok: true, material: 'scrap', condition: 65 });
  assert.equal(repairConstructionComponent(detailedWall, 'missing').ok, false);
  // Removing and replacing a part changes the rendered assembly and preserves part identity.
  assert.deepEqual(removeConstructionComponent(detailedWall, 'cladding'), { ok: true, material: 'timber' });
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'cladding')?.installed, false);
  assert.equal(removeConstructionComponent(detailedWall, 'cladding').ok, false);
  assert.deepEqual(replaceConstructionComponent(detailedWall, 'cladding'), { ok: true, material: 'timber' });
  const fullWallCollision = constructionCollisionParts(detailedWall);
  assert.equal(buildStaticColliders({ blocks: [detailedWall], stations: [] }).length, fullWallCollision.filter((part) => part.y - part.h / 2 <= 1.8).length, 'walking collision should use the installed-member profile below head height');
  assert.ok(fullWallCollision.some((part) => part.componentId === 'cladding'), 'installed cladding should contribute collision geometry');
  assert.ok(fullWallCollision.some((part) => part.componentId === 'frame'), 'installed frame should contribute collision geometry');
  removeConstructionComponent(detailedWall, 'cladding');
  const strippedWallCollision = constructionCollisionParts(detailedWall);
  assert.ok(!strippedWallCollision.some((part) => part.componentId === 'cladding'), 'removed cladding must no longer collide');
  assert.ok(strippedWallCollision.some((part) => part.componentId === 'frame'), 'the remaining frame should still collide');
  assert.equal(buildStaticColliders({ blocks: [detailedWall], stations: [] }).length, strippedWallCollision.filter((part) => part.y - part.h / 2 <= 1.8).length, 'stripping cladding should immediately update the walking collision profile below head height');
  removeConstructionComponent(detailedWall, 'frame');
  assert.equal(constructionCollisionParts(detailedWall).length, 0, 'removing the frame and cladding should leave no solid wall members');
  replaceConstructionComponent(detailedWall, 'frame');
  assert.ok(constructionCollisionParts(detailedWall).some((part) => part.componentId === 'frame'), 'replacing the frame should restore its collision geometry');
  assert.deepEqual(replaceConstructionComponent(detailedWall, 'cladding'), { ok: true, material: 'timber' });
  damageConstruction(detailedWall, 100, 'cladding');
  assert.ok(!constructionCollisionParts(detailedWall).some((part) => part.componentId === 'cladding'), 'a completely failed member should lose its collision geometry');
  assert.ok(constructionCollisionParts(detailedWall).some((part) => part.componentId === 'frame'), 'failure of cladding should leave the frame collision intact');
  repairConstructionComponent(detailedWall, 'cladding');
  assert.ok(constructionCollisionParts(detailedWall).some((part) => part.componentId === 'cladding'), 'repair should restore a failed member collision profile');
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'cladding')?.condition, 25);
  assert.equal(replaceConstructionComponent(detailedWall, 'cladding').ok, false);
  damageConstruction(detailedWall, 70, 'fixings');
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'fixings')?.condition, 0);
  removeConstructionComponent(detailedWall, 'fixings');
  assert.equal(repairConstructionComponent(detailedWall, 'fixings').ok, false);
  assert.equal(repairConstruction(detailedWall).ok, false, 'whole-piece repair must not repair missing parts');
  assert.equal(detailedWall.construction?.components?.find((part) => part.id === 'fixings')?.condition, 0);


  const coreWall = createConstructionBlock('player-build:timber-wall:1:13', 'timber-wall', 0, 12, 0);
  const upperWall = createConstructionBlock('player-build:timber-wall:1:14', 'timber-wall', 0, 12, 0);
  upperWall.y = 2.4;
  const coreChain = [coreWall, upperWall];
  refreshConstructionConnections(coreChain);
  assert.equal(upperWall.construction?.supported, true);
  assert.equal(removeConstructionComponent(coreWall, 'frame').ok, true);
  refreshConstructionConnections(coreChain);
  assert.equal(coreWall.construction?.supported, false);
  assert.equal(upperWall.construction?.supported, false);
  assert.equal(replaceConstructionComponent(coreWall, 'frame').ok, true);
  refreshConstructionConnections(coreChain);
  assert.equal(upperWall.construction?.supported, true);
  removeConstructionComponent(coreWall, 'frame');
  refreshConstructionConnections(coreChain);
  assert.deepEqual(advanceConstructionStability(coreChain, 2.5), [], 'unsupported pieces should remain unstable before the collapse threshold');
  assert.equal(coreWall.construction?.unsupportedSeconds, 2.5);
  assert.equal(replaceConstructionComponent(coreWall, 'frame').ok, true);
  refreshConstructionConnections(coreChain);
  assert.deepEqual(advanceConstructionStability(coreChain, 0.5), [], 'restored support should reset the instability timer');
  assert.equal(coreWall.construction?.unsupportedSeconds, 0);
  removeConstructionComponent(coreWall, 'frame');
  refreshConstructionConnections(coreChain);
  assert.deepEqual(advanceConstructionStability(coreChain, 2.5), []);
  const newlyCollapsed = advanceConstructionStability(coreChain, 0.5);
  assert.ok(newlyCollapsed.includes(coreWall.id), 'unsupported core should collapse after three seconds');
  assert.equal(coreWall.construction?.collapsed, true);
  assert.equal(coreWall.solid, false);
  assert.equal(buildStaticColliders({ blocks: coreChain, stations: [] }).length, 0, 'collapsed pieces must no longer block on-foot movement');
  assert.equal(removeConstructionComponent(coreWall, 'cladding').ok, false, 'collapsed structures cannot be stripped as standing pieces');
  assert.equal(replaceConstructionComponent(coreWall, 'frame').ok, false, 'collapsed structures must be dismantled rather than repaired in place');
  assert.equal(repairConstruction(coreWall).ok, false);
  assert.equal(repairConstructionComponent(coreWall, 'frame').ok, false);
  assert.deepEqual(advanceConstructionStability(coreChain, 1), [], 'collapsed pieces must not emit repeated collapse events');
  const rubbleVisual = buildBlockVisual(coreWall);
  let rubbleMeshes = 0;
  rubbleVisual.traverse((object) => { if (object instanceof Object && object.type === 'Mesh') rubbleMeshes++; });
  assert.ok(rubbleMeshes >= 3, 'collapsed pieces should render as debris rather than a standing assembly');



  // Built pieces render as separate, inspectable meshes rather than a single placeholder box.
  for (const kind of ['timber-wall', 'timber-floor', 'timber-post', 'scrap-panel']) {
    const piece = createConstructionBlock('player-build:' + kind + ':visual:1', kind, 0, 0, 0);
    const visual = buildBlockVisual(piece);
    const renderedParts = [];
    visual.traverse((object) => {
      if (object.userData.constructionComponentId) renderedParts.push(object.userData.constructionComponentId);
    });
    assert.ok(renderedParts.length > 1, kind + ' should render multiple physical subcomponents');
    const removable = piece.construction.components?.[0];
    assert.ok(removable);
    removeConstructionComponent(piece, removable.id);
    const damagedVisual = buildBlockVisual(piece);
    const remainingParts = [];
    damagedVisual.traverse((object) => { if (object.userData.constructionComponentId) remainingParts.push(object.userData.constructionComponentId); });
    assert.ok(!remainingParts.includes(removable.id), kind + ' should omit removed parts from the rendered assembly');
    const selectedPart = piece.construction.components?.[0]?.id;
    assert.ok(selectedPart);
    assert.ok(highlightConstructionComponent(visual, selectedPart) > 0, kind + ' should visibly highlight its selected component');
    assert.equal(highlightConstructionComponent(visual), 0, kind + ' should clear the previous highlight');
    for (const part of piece.construction.components ?? []) {
      assert.ok(renderedParts.includes(part.id), kind + ' should render ' + part.id);
    }
  }

  console.log('Construction tests passed: catalogue, rotated placement, boundaries, overlap, player clearance, member-level attachment links, condition damage, subcomponent condition, material-specific repair, removable/replaceable parts, core support failure, physical subcomponent rendering, floor collision and dismantle refunds.');
} finally {
  await server.close();
}
