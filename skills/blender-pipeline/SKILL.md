---
name: blender-pipeline
description: Build, bake, check and export game models with Blender scripts from the command line. Use for any 3D model or baked lighting.
---

# Blender pipeline

Run from the repository root in PowerShell:
```
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --python-exit-code 1 --python tools\blender\build_car.py
```
`--python-exit-code 1` makes a script error fail the command. Without it, errors can slip by.

**Axes.** The game uses metres, +Y up, +Z forward, +X to the car's left. In Blender, build with +Z up
and the car's nose toward **-Y**, and export with `export_yup=True`. Test it once with a colored arrow
before modelling.

**Parts.** One object per contract part, named exactly. Put each origin at its pivot (wheel at the hub,
wing at its mount). Apply scale and rotation before export.

**Making it look real**
- Build from the actual structure: tube frame, cage, tank, hood, wing panels with side boards. Don't
  sculpt one lump.
- Bevel edges so they catch light. Use weighted normals.
- Use a small set of shared materials with a texture atlas. Paint, bare metal, rubber, clay.
- Mud is a separate mask the game can fade in.

**Budgets to start with**
| | Low | High |
|---|---|---|
| Player car | 15k triangles | 60k triangles |
| Rival car | 6k | 25k |
| Largest texture | 1024 | 2048 |

**Baking.** Bake the track lights into the track and stands. The laptop bakes on its processor, so test
at low samples first, then run the final bake at night with the Lead's OK. Bake one piece at a time and
save after each.

**Export and compress.** `bpy.ops.export_scene.gltf(filepath=..., export_format='GLB', export_apply=True, export_yup=True)`,
then compress with `@gltf-transform/cli` 4.5.1. Check that part names survive compression.

**Check the result.** Reload the exported file and print part names, sizes and triangle counts against
the contract. Then render front, side and three-quarter views and open the pictures.
