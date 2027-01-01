import { createRequire } from 'node:module';
const R='__REPO__/packages/assets/', req=createRequire(R+'package.json');
const { NodeIO } = await import(req.resolve('@gltf-transform/core')), { ALL_EXTENSIONS } = await import(req.resolve('@gltf-transform/extensions')), { MeshoptDecoder } = await import(req.resolve('meshoptimizer')); await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(process.env.HOME+'/git/game-assets-raw/kaykit/Character-Pack-Adventures-1.0/addons/kaykit_character_pack_adventures/Characters/gltf/Rogue.glb'); console.log(d.getRoot().listAnimations().length, d.getRoot().listAnimations().map(a=>a.getName()).filter(n=>/Sit|Lie|Walk/.test(n)).join(' '));
