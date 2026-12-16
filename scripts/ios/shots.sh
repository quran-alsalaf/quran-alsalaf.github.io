#!/usr/bin/env bash
# لقطات تطبيق الآيفون على المحاكي (الآيفون ١، ٢٠٢٦-١٢-١٦): يشغّله فحص «تطبيق الآيفون» (.github/workflows/ios.yml)
# بعد بناء نسخة المحاكي (فيها جولة src/lib/iosShots.js). صاحب المشروع لا يملك آيفون، فيرى التطبيق من هذه اللقطات.
#   bash scripts/ios/shots.sh <ملف App.app> <مجلد اللقطات>
# لكل جهاز (آيفون وآيباد): محاكٍ جديد بالعربية، يُثبَّت فيه التطبيق ويُفتح، ثم تُطلب كل شاشة برابط
# quranalsalaf://shot/<الخطوة> وتُصوَّر. وفي الآيفون فيديو لسحب الرجوع. والآيباد بالطول ثم بالعرض.
set -uo pipefail

APP="$1"
OUT="$2"
BUNDLE=com.quranalsalaf.app
mkdir -p "$OUT"

# أحدث نظام iOS في المحاكي، وأحدث جهاز من النوع المطلوب يدعمه هذا النظام (supportedDeviceTypes بترتيبها)
RUNTIMES=$(xcrun simctl list runtimes -j)
RT=$(jq -c '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | sort_by(.version | split(".") | map(tonumber)) | last' <<<"$RUNTIMES")
RUNTIME=$(jq -r '.identifier' <<<"$RT")
devtype() { jq -r --arg p "$1" '[.supportedDeviceTypes[] | select(.name | test($p))] | last | .identifier // empty' <<<"$RT"; }
echo "النظام: $RUNTIME"
[ -n "$RUNTIME" ] && [ "$RUNTIME" != null ] || { echo "لا نظام iOS في المحاكي"; exit 1; }

shot() { xcrun simctl io "$UDID" screenshot --type=png "$OUT/$1.png" >/dev/null && echo "  ✓ $1"; }
go() { xcrun simctl openurl "$UDID" "quranalsalaf://shot/$1"; sleep "${2:-3}"; }

# يُدير المحاكي (قائمة Device في تطبيق Simulator). قد يرفضه الجهاز السحابي، فلا يوقف ما بعده
rotate() {
  osascript -e 'tell application "Simulator" to activate' \
    -e "tell application \"System Events\" to tell process \"Simulator\" to click menu item \"$1\" of menu \"Device\" of menu bar 1" >/dev/null 2>&1 \
    && sleep 3 && return 0
  echo "  (تعذّر تدوير المحاكي)"
  return 1
}

boot() {
  local name="$1" type="$2"
  [ -n "$type" ] || { echo "لا جهاز $name يدعمه $RUNTIME"; exit 1; }
  echo "الجهاز: $type"
  UDID=$(xcrun simctl create "$name" "$type" "$RUNTIME") || exit 1
  # العربية لغة الجهاز (قائمة المشاركة ونوافذ النظام بالعربية)
  xcrun simctl boot "$UDID"
  xcrun simctl spawn "$UDID" defaults write -g AppleLanguages -array ar
  xcrun simctl spawn "$UDID" defaults write -g AppleLocale -string ar_SA
  xcrun simctl shutdown "$UDID"
  xcrun simctl boot "$UDID"
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  open -a Simulator --args -CurrentDeviceUDID "$UDID" || true
  xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 || true
  xcrun simctl install "$UDID" "$APP"
  xcrun simctl launch "$UDID" "$BUNDLE" >/dev/null
  # أول فتح: شاشة الإقلاع ثم التطبيق
  sleep 4
  shot "$3-launch"
  sleep 8
}

# ---------- الآيفون ----------
boot "iPhone" "$(devtype '^iPhone [0-9]+$')" iphone
[ -s "$OUT/iphone-launch.png" ] || { echo "لم تُلتقط صورة من الآيفون"; exit 1; }
go "reset?bg=beige" 9
shot iphone-mushaf-light
go chrome 2; shot iphone-chrome-light
go settings; shot iphone-settings-light
go contact; shot iphone-contact-light
go study 4; shot iphone-study-light
go verse; shot iphone-verse-light
go share 5; shot iphone-share-light
go sharesheet 4; shot iphone-sharesheet
# سحب الرجوع: فيديو، ولقطة في منتصفه (السهم ظاهر) وبعده (أُغلقت الإعدادات)
xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/iphone-swipe-back.mp4" &
REC=$!
sleep 2
xcrun simctl openurl "$UDID" "quranalsalaf://shot/swipe"
sleep 2.4; shot iphone-swipe-arrow
sleep 3; shot iphone-swipe-done
kill -INT "$REC"; wait "$REC" 2>/dev/null
go "reset?bg=gray" 9
shot iphone-mushaf-dark
go chrome 2; shot iphone-chrome-dark
go settings; shot iphone-settings-dark
go home 1
if rotate "Rotate Left"; then
  shot iphone-landscape
  go chrome 2; shot iphone-landscape-chrome
  rotate "Rotate Right" >/dev/null
fi
xcrun simctl shutdown "$UDID"

# ---------- الآيباد ----------
boot "iPad" "$(devtype '^iPad Air')" ipad
go "reset?bg=beige" 9
shot ipad-portrait
go settings; shot ipad-settings
go home 1
if rotate "Rotate Left"; then
  shot ipad-landscape
  go chrome 2; shot ipad-landscape-chrome
  go "reset?bg=gray" 9; shot ipad-landscape-dark
fi
xcrun simctl shutdown "$UDID"

ls -1 "$OUT"
# لقطات الآيفون الأساسية كلها، وإلا فشل الفحص (لا يُعدّ ناجحًا بلا صور)
for n in iphone-mushaf-light iphone-settings-light iphone-mushaf-dark ipad-portrait; do
  [ -s "$OUT/$n.png" ] || { echo "ناقصة: $n"; exit 1; }
done
