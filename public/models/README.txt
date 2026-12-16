human.glb - realistic human for the 3D viewer (pilot: spin bike).
Made from MakeHuman 1.1 assets (base mesh hm08, male/muscle targets, default skeleton + weights),
released by the MakeHuman project under CC0 1.0 (no attribution needed, free for any use).
Rebuild: python3 scripts/build_human.py <makehuman/data dir> human_raw.glb 0.5
         npx @gltf-transform/cli meshopt human_raw.glb public/models/human.glb --level medium
