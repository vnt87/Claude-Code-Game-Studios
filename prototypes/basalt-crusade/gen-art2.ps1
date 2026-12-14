$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\artgen2.log'
Set-Content -Path $log -Value 'artgen2 start'

$prompt = @"
Use your image generation tool to generate EIGHT images. All must share one
art style: vibrant 3D-rendered mobile strategy game sprites, cute chibi
proportions, full body, facing the camera, dramatic rim lighting, Warhammer
40000 flavoured, isolated on a plain flat white background, no text, no
watermark, no logos.
Save under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\ with
these exact filenames:
1. unit_dread.png - chibi heavy siege walker marine: bulky dark blue power
   armour siege mech with shoulder shields, a storm cannon arm and gold trim.
2. unit_sniper.png - chibi sharpshooter with a long scoped rifle, hooded,
   camo cloak, muted green tones.
3. unit_medic.png - chibi field medic in white and red power armour with a
   halo drone overhead and a healing stave.
4. unit_storm.png - chibi jump assault trooper with a jetpack and twin
   autocannons, white armour with red accents.
5. enemy_warlord.png - chibi chaos warlord boss: horned helmet, burning
   eyes, huge axe, dark red armour.
6. enemy_gorgon.png - chibi hive gorgon boss: huge green-armoured tyrant
   monster with scythe limbs and a gaping maw.
Images 7-8 are wide landscape battle banner paintings (painterly, epic,
dark fantasy sci-fi, no text):
7. banner_canyon.png - desert canyon fortress at dusk, rust-red rock,
   sniper ridges and dust.
8. banner_hive.png - hive city undergrowth at night, purple-teal warp glow
   and bone architecture.
After generating, verify each file exists and print the file list with sizes.
"@

$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== artgen2 done'