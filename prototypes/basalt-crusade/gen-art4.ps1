$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\artgen4.log'
Set-Content -Path $log -Value 'artgen4 start'
$prompt = @"
Use your image generation tool to generate FOUR wide landscape battle
background paintings. Style: painterly epic dark-fantasy sci-fi matte
painting, rich atmosphere, soft god rays, desaturated enough that small
bright character sprites will read on top, no characters, no text,
no watermark. Each image 16:9-ish, slightly darker at the edges
(vignette), lighter in the upper middle.
Save under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\ with
these exact filenames:
1. bg_forest.png - ancient mossy battlefield at dusk: giant fern fronds,
   crumbling green-stone arches, drifting spores and fireflies.
2. bg_wasteland.png - ash wasteland under a blood-red sky: burnt banners,
   smouldering ruins, embers in the air.
3. bg_canyon.png - rust-red desert canyon at golden hour: towering mesas,
   heat haze, dust motes.
4. bg_hive.png - night-time hive city undergrowth: bone towers and warp
   glow in violet-teal, hanging cables, mist.
After generating, verify each file exists and print the file list with sizes.
"@
$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== artgen4 done'
