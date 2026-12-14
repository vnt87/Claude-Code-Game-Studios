$ErrorActionPreference = 'Continue'
$log = 'D:\Git\game-basalt-test\prototypes\basalt-crusade\gen-ui2.log'
Set-Content -Path $log -Value 'gen-ui2 start'
$prompt = @"
Use your image generation tool to generate THIRTEEN UI component textures for a
Warhammer-40k mobile tactics game. Style: painted 3D-rendered ornate metal
and leather, burnished gold trim with engraved detail, deep navy surfaces,
crimson accents. Each component is ONE isolated object centred on a plain
flat white background with even margins, no text, no watermark, no shadows
on the background.

1. ui_panel.png - square ornate panel: heavy gold metal frame with corner
   brackets and diamond studs, dark navy embossed leather centre with faint
   diagonal texture. Frame width uniform on all four sides.
2. ui_panel_sel.png - same panel but the frame is brighter polished gold
   with a subtle green inner glow.
3. ui_ribbon_blue.png - wide horizontal banner: navy cloth band with gold
   trim lines top and bottom, forked swallowtail ends, small gold skull
   pins where the tails fold. Flat tileable middle.
4. ui_ribbon_red.png - the same banner in deep crimson cloth.
5. ui_button.png - wide rectangular button plate: glossy embossed deep
   green centre, heavy gold bevelled border, four corner rivets. Empty
   centre for a label.
6. ui_chip.png - wide pill-shaped dark navy plate with a thin gold rim
   and soft inner shadow. Empty interior.
7. ui_medallion.png - round gold coin medallion with an eagle-and-skull
   relief, raised rim.
8. ui_star_gold.png - single bevelled polished gold five-point star.
9. ui_star_empty.png - the same star in dull dark grey bronze.
10. ui_divider.png - wide thin ornate gold divider line with a small
   centre skull flourish and tapered ends.
11. ui_title.png - wide title plaque: gold bevelled frame, navy centre,
   small red hanging banners at both sides, tiny cathedral spire ornaments
   on the top corners. Empty centre for text.
12. ui_endturn.png - round button: gold laurel-leaf ring around a deep
   green embossed centre with a thin gold inner ring.
13. ui_ability.png - round button: gold rim, dark navy centre with a
   glowing cyan lightning-bolt relief in the middle.

Save all under D:\Git\game-basalt-test\prototypes\basalt-crusade\design\ui\
with those exact filenames. After generating, verify each file exists and
print the file list with sizes.
"@
$prompt | codex exec --approve-for-me -C D:\Git\game-basalt-test - 2>&1 | Out-File -Append -FilePath $log
Add-Content -Path $log -Value '=== gen-ui2 done'
