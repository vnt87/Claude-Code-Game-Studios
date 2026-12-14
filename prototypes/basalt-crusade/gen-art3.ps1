$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\artgen3.log'
Set-Content -Path $log -Value 'artgen3 start'
$prompt = @"
Use your image generation tool to generate EIGHT images. All must share one
art style: vibrant 3D-rendered mobile game icons and props, painterly detail,
Warhammer 40000 flavoured, dramatic lighting, plain flat white background,
no text, no watermark.
Save under D:\Git\game-basalt-test\prototypes\basalt-crusade\assets\ with
these exact filenames:
1. crate_common.png - a rugged steel and wood war supply crate with gold
   trim and skull buckle, closed, seen straight on.
2. crate_elite.png - an ornate elite crate: crimson panels, heavy gold
   filigree, glowing warp runes.
3. icon_weapon.png - game icon of a glowing plasma sword, slight angle.
4. icon_armor.png - game icon of a power armour chest plate, gold trim.
5. icon_trinket.png - game icon of a glowing amber amulet on a chain.
6. icon_shard.png - game icon of a cluster of faceted crystal shards,
   teal glow.
7. icon_energy.png - game icon of a glass vial filled with glowing green
   energy liquid.
8. icon_crown.png - game icon of a gold promotion crown with a red gem.
After generating, verify each file exists and print the file list with sizes.
"@
$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== artgen3 done'
