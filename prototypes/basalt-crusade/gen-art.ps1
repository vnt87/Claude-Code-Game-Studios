$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\artgen.log'
Set-Content -Path $log -Value 'artgen start'

$promptA = @"
Use your image generation tool to generate SIX images. All six must share one art style: vibrant 3D-rendered mobile strategy game sprites, cute chibi proportions, full body, facing the camera, dramatic rim lighting, Warhammer 40000 flavoured, isolated on a plain flat white background, no text, no watermark, no logos.
Save each file under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\ with these exact filenames:
1. unit_templar.png - a chibi blue power-armored space marine knight with gold trim, glowing cyan visor and glowing cyan energy sword, white cloak tabard with a skull emblem.
2. unit_gunner.png - a chibi female warrior with a dark braided bun, dark grey power armor, red cape and holding a glowing blue plasma gun.
3. unit_walker.png - a chibi crab-shaped copper and orange war walker machine with mechanical spider legs and a glowing green energy core.
4. enemy_ork.png - a chibi green-skinned ork boy with a big slugger rifle, rusty scrap armor and one tusk.
5. enemy_chaos.png - a chibi red and black chaos space marine with horns, flaming axe and burning eyes.
6. enemy_tyrant.png - a chibi purple and green insectoid hive tyrant boss with scythe claws and a carapace shell.
After generating, verify each file exists and print the file list with sizes.
"@

$promptB = @"
Use your image generation tool to generate EIGHT images and save them under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\ with these exact filenames.
Images 1-4 are top-down terrain tiles for a painterly mobile strategy game. Each must be a single hexagonal tile whose six sides touch the image edges (pointy-top hexagon), with the area outside the hexagon filled with plain white:
1. hex_grass.png - lush green grass with small tufts, painterly handpainted style.
2. hex_dirt.png - cracked ochre desert dirt with pebbles.
3. hex_stone.png - grey cracked stone pavement with metal rivets and a faint aquila engraving.
4. hex_lava.png - glowing molten orange lava with dark rock crust, emits light.
Images 5-7 are wide landscape battle banner paintings (painterly, epic, dark fantasy sci-fi, no text):
5. banner_ork.png - ork raiders with big gunz charging through a glowing green forcefield gate at a fortress.
6. banner_chaos.png - a chaos space marine standing before a burning gothic cathedral under a red sky.
7. banner_tyrant.png - a huge hive tyrant monster looming over a ruined hive city at night.
Image 8:
8. emblem_skull.png - an ornate golden winged skull emblem wrapped in a green laurel wreath, symmetric, centered on a plain white background, game UI icon style.
After generating, verify each file exists and print the file list with sizes.
"@

Add-Content -Path $log -Value '=== promptA start'
codex exec --sandbox workspace-write -C D:\Git\game-basalt-test $promptA 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== promptB start'
codex exec --sandbox workspace-write -C D:\Git\game-basalt-test $promptB 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== artgen done'