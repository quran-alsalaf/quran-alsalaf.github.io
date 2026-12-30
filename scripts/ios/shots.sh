#!/usr/bin/env bash
# لقطات تطبيق الآيفون على المحاكي (الآيفون ١، ٢٠٢٦-١٢-١٦): يشغّله فحص «تطبيق الآيفون» (.github/workflows/ios.yml)
# بعد بناء نسخة المحاكي (فيها جولة src/lib/iosShots.js). صاحب المشروع لا يملك آيفون، فيرى التطبيق من هذه اللقطات.
#   bash scripts/ios/shots.sh <ملف App.app> <مجلد اللقطات>
# لكل جهاز (آيفون وآيباد): محاكٍ جديد بالعربية، يُثبت فيه التطبيق ويُفتح، ثم تُطلب كل شاشة بكتابة اسمها في
# Documents/shot-cmd.txt داخل مجلد التطبيق، فينفّذها ويكتب shot-done.txt، فتُصوَّر. وفي الآيفون فيديو لسحب الرجوع.
# والآيباد بالطول ثم بالعرض.
set -uo pipefail

APP="$1"
OUT="$2"
BUNDLE=com.quranalsalaf.app
mkdir -p "$OUT"

# أحدث نظام iOS في المحاكي، وأحدث جهاز من النوع المطلوب يدعمه هذا النظام (supportedDeviceTypes بترتيبها)
RUNTIMES=$(xcrun simctl list runtimes -j)
RT=$(jq -c '[.runtimes[] | select(.isAvailable and .platform == "iOS")] | sort_by(.version | split(".") | map(tonumber)) | last' <<<"$RUNTIMES")
RUNTIME=$(jq -r '.identifier' <<<"$RT")
# أحدثها: بأكبر رقم في اسمه (iPhone 17 بعد iPhone 9، وiPad Air 13-inch (M3) بعد (M2))
devtype() { jq -r --arg p "$1" '[.supportedDeviceTypes[] | select(.name | test($p))] | sort_by(.name | [scan("[0-9]+") | tonumber]) | last | .identifier // empty' <<<"$RT"; }
echo "النظام: $RUNTIME"
[ -n "$RUNTIME" ] && [ "$RUNTIME" != null ] || { echo "لا نظام iOS في المحاكي"; exit 1; }

# وقت كل خطوة في سجل الفحص (لمعرفة ما أبطأ إن طال)
log() { echo "$(date -u +%H:%M:%S) $*"; }
# يشغل أمرًا ويقطعه بعد s ثانية: قد يعلق أمر للمحاكي على الجهاز السحابي البطيء فيستنفد وقت الفحص كله (٢٠٢٦-١٢-١٧:
# علق إغلاق التطبيق ٣٥ دقيقة). ولا يوقف ما بعده
limit() {
  local s="$1"; shift
  "$@" & local p=$!
  ( sleep "$s"; kill -9 "$p" 2>/dev/null && echo "  (قُطع بعد ${s} ثانية: $*)" ) & local w=$!
  wait "$p"; local r=$?
  kill "$w" 2>/dev/null; wait "$w" 2>/dev/null
  return $r
}
# يفتح التطبيق بالعربية (لغته وقائمة المشاركة فيه) دون تغيير لغة الجهاز كله، فلا يُعاد تشغيل الجهاز لها
launch() { limit 120 xcrun simctl launch "$UDID" "$BUNDLE" -AppleLanguages '(ar)' -AppleLocale ar_SA >/dev/null; }
shot() { limit 60 xcrun simctl io "$UDID" screenshot --type=png "$OUT/$1.png" >/dev/null && log "  ✓ $1"; }
# لقطة المحاكي المُدار تخرج بوضع الجهاز بالطول، فتُعدَّل لتُرى بالعرض (sips في ماك: تدوير ٢٧٠ درجة مع عقارب الساعة، أي ٩٠ عكسها، لأن الجهاز أُدير لليسار)
wide() { shot "$1" && sips -r 270 "$OUT/$1.png" >/dev/null; }
docs() { echo "$(xcrun simctl get_app_container "$UDID" "$BUNDLE" data)/Documents"; }
# يطلب خطوة ولا ينتظرها
send() { local d; d=$(docs); mkdir -p "$d"; rm -f "$d/shot-done.txt"; printf '%s' "$1" > "$d/shot-cmd.txt"; }
# ينتظر تمام الخطوة المطلوبة (حتى ٩٠ ثانية: جهاز ماك السحابي بطيء)
done_wait() {
  local d; d=$(docs)
  for _ in $(seq 1 180); do [ -e "$d/shot-done.txt" ] && return 0; sleep 0.5; done
  echo "  (لم تتم الخطوة $1)"
}
# يطلب خطوة وينتظر تمامها، ثم مهلة ليستقر ما على الشاشة
go() { log "← $1"; send "$1"; done_wait "$1"; sleep "${2:-3}"; }
# يعيد فتح التطبيق (لتُطبَّق الخلفية، أو لإغلاق نافذة من النظام)، وينتظر أن تعمل الجولة فيه
relaunch() {
  limit 60 xcrun simctl terminate "$UDID" "$BUNDLE" >/dev/null 2>&1 || true
  launch
  sleep 5
  go home 4
}

# حال مشغل التلاوة في السجل (آيفون ٢ أ): الحالة والآية الجارية وعدد الانتقالات
state() { go state 1; local f; f="$(docs)/shot-state.txt"; cat "$f" 2>/dev/null > "$OUT/$1.json"; log "  حال المشغل ($1): $(cat "$OUT/$1.json" 2>/dev/null)"; }
field() { sed -n "s/.*\"$2\":\([^,}]*\).*/\1/p" "$OUT/$1.json" 2>/dev/null; }

# أمر من قائمة Device في تطبيق Simulator (كالقفل والشاشة الرئيسية). قد يرفضه الجهاز السحابي، فلا يوقف ما بعده
menu() {
  osascript -e 'tell application "Simulator" to activate' \
    -e "tell application \"System Events\" to tell process \"Simulator\" to click menu item \"$1\" of menu \"Device\" of menu bar 1" >/dev/null 2>&1
}

# يُدير المحاكي (قائمة Device في تطبيق Simulator). قد يرفضه الجهاز السحابي، فلا يوقف ما بعده
rotate() {
  osascript -e 'tell application "Simulator" to activate' \
    -e "tell application \"System Events\" to tell process \"Simulator\" to click menu item \"$1\" of menu \"Device\" of menu bar 1" >/dev/null 2>&1 \
    && sleep 6 && return 0
  echo "  (تعذر تدوير المحاكي)"
  return 1
}

# صور الويدجت التي رسمها التطبيق (خطوة widgets) إلى مجلد اللقطات: <الجهاز>-widget-<الاسم>.png
widgets_copy() {
  cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/$1-widgets.json"; log "  صور الويدجت: $(cat "$OUT/$1-widgets.json" 2>/dev/null)"
  local f
  for f in "$(docs)/widgets/"*.png; do
    [ -s "$f" ] && cp "$f" "$OUT/$1-widget-$(basename "$f")" && log "  ✓ $1-widget-$(basename "$f" .png)"
  done
  rm -rf "$(docs)/widgets"
}

boot() {
  local name="$1" type="$2"
  [ -n "$type" ] || { echo "لا جهاز $name يدعمه $RUNTIME"; exit 1; }
  echo "الجهاز: $type"
  UDID=$(xcrun simctl create "$name" "$type" "$RUNTIME") || exit 1
  xcrun simctl boot "$UDID"
  xcrun simctl bootstatus "$UDID" -b >/dev/null
  log "اشتغل الجهاز"
  open -a Simulator --args -CurrentDeviceUDID "$UDID" || true
  xcrun simctl status_bar "$UDID" override --time "9:41" --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3 || true
  xcrun simctl install "$UDID" "$APP"
  # إذن الإشعارات قبل أول فتح (آيفون ٣ أ): سؤال الإذن إن ظهر يبقى فوق التطبيق ولو أُعيد فتحه، فيحجب ما بعده،
  # ولا يُضغط «السماح» في المحاكي. وبه يظهر إشعار التذكير (ولا يسأل تحميل القارئ عن الإشعارات في اللقطات)
  if command -v applesimutils >/dev/null 2>&1; then
    if limit 90 applesimutils --byId "$UDID" --bundle "$BUNDLE" --setPermissions notifications=YES >/dev/null 2>&1; then log "  أُذن بالإشعارات في المحاكي"; else log "  (تعذر الإذن بالإشعارات في المحاكي)"; fi
  else
    log "  (لا applesimutils: لا إذن بالإشعارات في المحاكي)"
  fi
  # إذن «الإضافة إلى الصور» في الآيفون قبل أول فتح (آيفون ٣ ب): فيُحفظ بلا سؤال وتُرى الصورة في «الصور». ويبقى
  # الآيباد بلا إذن ليُصوَّر سؤاله في آخر جولته (السؤال يبقى فوق التطبيق فيحجب ما بعده)
  if [ "$3" = iphone ]; then
    if limit 60 xcrun simctl privacy "$UDID" grant photos-add "$BUNDLE" >/dev/null 2>&1; then log "  أُذن بالإضافة إلى الصور"; else log "  (تعذر الإذن بالإضافة إلى الصور)"; fi
  fi
  launch
  # أول فتح: شاشة الإقلاع (الكتاب على الكحلي) إن لحقتها اللقطة، ثم التطبيق
  shot "$3-launch"
  sleep 2.5
  shot "$3-loading"
  # يكتب التطبيق حال البداية في أول فتح (src/main.jsx)، فيُعاد فتحه لتُطبَّق كلها
  go home 2
  relaunch
}

# ---------- الآيفون ----------
boot "iPhone" "$(devtype '^iPhone [0-9]+( Pro)?$')" iphone
[ -s "$OUT/iphone-launch.png" ] || { echo "لم تُلتقط صورة من الآيفون"; exit 1; }
shot iphone-mushaf-light
go chrome 2; shot iphone-chrome-light
go settings; shot iphone-settings-light
go contact; shot iphone-contact-light
go study 4; shot iphone-study-light
go verse; shot iphone-verse-light
go share 5; shot iphone-share-light
# الحفظ في الصور (آيفون ٣ ب): رسالة «حُفظت الصورة في الصور» (تبقى ثانيتين ونصفًا)، وهي لا تظهر إلا بعد نجاح الحفظ في الآيفون
go save 0.3; shot iphone-save-done
cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/save.json"; log "  الحفظ في الصور: $(cat "$OUT/save.json" 2>/dev/null)"
if grep -q 'حُفظت الصورة في الصور' "$OUT/save.json" 2>/dev/null; then log "  ✓ حُفظت الصورة في الصور"; else log "  ✗ لم تُحفظ الصورة في الصور"; fi
# قائمة النظام تظهر بعد أن تُكتب الصورة ملفًا (بطيء في المحاكي)
go sharesheet 15; shot iphone-sharesheet
# قائمة المشاركة من النظام لا تُغلق من داخل الصفحة: يُعاد فتح التطبيق
relaunch
# نافذة نجوم آبل (آيفون ٣ ب: تظهر دائمًا في نسخة التطوير، وفي TestFlight لا). (ولقطة تطبيق «الصور» نفسه لا تفيد:
# أول فتح له في المحاكي شاشة «ما الجديد» من آبل، ٢٠٢٦-١٢-١٨؛ والحفظ يثبته جواب الإضافة في السجل)
go rate 5; shot iphone-rate-prompt
relaunch
# تنبيه التحديث (آيفون ٣ ب): جواب آب ستور عن آخر نسخة. قبل النشر لا تطبيق فيه، فيرجع النسخة المثبتة وحدها
go updcheck 1; cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/update-check.json"; log "  سؤال آب ستور: $(cat "$OUT/update-check.json" 2>/dev/null)"
if grep -q '"current"' "$OUT/update-check.json" 2>/dev/null; then log "  ✓ إضافة تنبيه التحديث تعمل"; else log "  ✗ إضافة تنبيه التحديث لم تجب"; fi
# سحب الرجوع: فيديو، ولقطة والإصبع على الشاشة (السهم ظاهر) وبعد رفعه (أُغلقت الإعدادات)
go settings 3
xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/iphone-swipe-back.mp4" &
REC=$!
sleep 2
send swipe
sleep 1.5; shot iphone-swipe-arrow
done_wait swipe; sleep 2; shot iphone-swipe-done
kill -INT "$REC"; wait "$REC" 2>/dev/null
# التلاوة بمشغل الآيفون (آيفون ٢ أ): تبدأ، ثم تنتقل من آية إلى آية والتظليل معها. ولا يوقف الفحصَ ما لا يُرى
# على المحاكي (لا سمّاعة في الجهاز السحابي، والبثّ من الإنترنت): يُكتب في السجل وحده
# «تنزيل» المقدار أولًا (آيفون ٢ ب): يحفظه الآيفون على الجهاز، فتكون التلاوة بعده من ملف الجهاز (file://) لا من الإنترنت
go dlrange 2; shot iphone-download-range
go dlwait 1; cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/download-range.json"; log "  تنزيل المقدار: $(cat "$OUT/download-range.json" 2>/dev/null)"
shot iphone-download-range-done
if grep -q '"downloaded":true' "$OUT/download-range.json" 2>/dev/null; then log "  ✓ نُزل المقدار على الجهاز"; else log "  ✗ لم يظهر «تم تنزيله»"; fi
go listen 3; shot iphone-listen-sheet
go home 8; shot iphone-listen-playing
state listen-1
if grep -q '"url":"file://' "$OUT/listen-1.json" 2>/dev/null; then log "  ✓ التلاوة من ملف الجهاز"; else log "  ✗ التلاوة ليست من ملف الجهاز"; fi
sleep 25
state listen-2; shot iphone-listen-later
# سجل النظام للتطبيق في هذه المدة (المشغل وجلسة الصوت والشبكة)، للتشخيص
xcrun simctl spawn "$UDID" log show --last 2m --style compact --predicate 'process == "App" AND (subsystem BEGINSWITH "com.apple.coremedia" OR subsystem BEGINSWITH "com.apple.avfaudio" OR subsystem BEGINSWITH "com.apple.network" OR eventMessage CONTAINS "QuranAudio")' 2>/dev/null | tail -60 > "$OUT/listen-syslog.txt" || true
log "  سجل النظام للتلاوة: $(wc -l < "$OUT/listen-syslog.txt" 2>/dev/null) سطرًا"; tail -60 "$OUT/listen-syslog.txt" 2>/dev/null
S1=$(field listen-1 status); N1=$(field listen-1 n); S2=$(field listen-2 status); N2=$(field listen-2 n)
if [ "$S2" = '"playing"' ] && [ "${N2:-0}" -gt "${N1:-0}" ] 2>/dev/null; then
  log "  ✓ التلاوة بمشغل الآيفون تعمل وتنتقل بين الآيات ($N1 ← $N2)"
else
  log "  ✗ التلاوة لم تنتقل بين الآيات على المحاكي: $S1/$N1 ← $S2/$N2"
fi
# شاشة القفل والتلاوة جارية (بطاقة «يُشغل الآن») إن أتاحها المحاكي، ثم رجوع إلى التطبيق
if menu "Lock"; then
  sleep 4; shot iphone-lockscreen; state listen-locked
fi
go pause 1; state listen-paused
# «Home» لا يفتح قفل المحاكي (iOS 26)، فيبقى مقفلًا وما بعده خلف القفل (٢٠٢٦-١٢-١٧): إعادة فتح التطبيق تُظهره
relaunch
# تحميل قارئ لكامل القرآن (آيفون ٢ ب): يبدأ (ويسأل الآيفون عن الإشعارات أول مرة)، ويتقدّم عدد ملفاته، ثم يُوقف
# مؤقتًا بعد ثوانٍ (لا يُحمل القارئ كله في كل فحص: ٦٢٣٦ ملفًا)، ويبقى متوقفًا بما حُمل بعد إعادة فتح التطبيق.
# والمحاكي لا يدعم التحميل في الخلفية، فيكمل فيه بالجلسة العادية ("mode":"foreground")
dl() { go dlstate 1; cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/$1.json"; log "  تحميل القارئ ($1): $(cat "$OUT/$1.json" 2>/dev/null)"; }
go reciter 2; shot iphone-reciter-start
cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/reciter-start.json"; log "  بدء تحميل القارئ: $(cat "$OUT/reciter-start.json" 2>/dev/null)"
dl reciter-1
sleep 4
dl reciter-2
go picker 2; shot iphone-reciter-progress
C1=$(field reciter-1 count); C2=$(field reciter-2 count)
if [ "${C2:-0}" -gt "${C1:-0}" ] 2>/dev/null && grep -q '"status":"downloading"' "$OUT/reciter-2.json" 2>/dev/null; then
  log "  ✓ تحميل القارئ يتقدم ($C1 ← $C2)"
else
  log "  ✗ تحميل القارئ لم يتقدم: $C1 ← $C2"
fi
go dlpause 3; dl reciter-paused; shot iphone-reciter-paused
if grep -q '"active":null' "$OUT/reciter-paused.json" 2>/dev/null && grep -q 'paused [0-9]' "$OUT/reciter-paused.json" 2>/dev/null; then log "  ✓ أُوقف التحميل مؤقتًا"; else log "  ✗ لم يُوقف التحميل"; fi
relaunch
dl reciter-restored
CP=$(sed -n 's/.*"paused \([0-9]*\)\/.*/\1/p' "$OUT/reciter-paused.json"); CR=$(sed -n 's/.*"paused \([0-9]*\)\/.*/\1/p' "$OUT/reciter-restored.json")
if [ -n "$CR" ] && [ "${CR:-0}" -ge "${CP:-1}" ] 2>/dev/null; then log "  ✓ بقي متوقفًا بما حُمل بعد إعادة فتح التطبيق ($CP ← $CR)"; else log "  ✗ لم يبق التحميل المتوقف بعد إعادة الفتح: $CP ← $CR"; fi
# تذكير الختمة (آيفون ٣ أ): ختمة ورد بتذكير بعد دقيقتين ونصف تقريبًا (والإذن بالإشعارات عند تثبيت التطبيق، boot)،
# فبطاقتها بسطر «التذكير اليومي»، ثم يُقفل الجهاز ويُنتظر وقته: الإشعار على شاشة القفل. وإن لم يُقفل بقي التطبيق
# مفتوحًا فيظهر الإشعار في أعلاه
relaunch
go remind 1; cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/reminder.json"; log "  التذكير: $(cat "$OUT/reminder.json" 2>/dev/null)"
relaunch
go khatma 3; shot iphone-khatma-reminder
AT=$(field reminder at)
if [ "${AT:-0}" -gt 0 ] 2>/dev/null; then
  if menu "Lock"; then
    log "  أُقفل الجهاز، والتذكير $(field reminder time)"
    for _ in $(seq 1 150); do [ "$(date +%s)" -ge $((AT + 15)) ] && break; sleep 2; done
    shot iphone-reminder-lockscreen
  else
    for _ in $(seq 1 600); do [ "$(date +%s)" -ge $((AT + 1)) ] && break; sleep 0.5; done
    shot iphone-reminder-banner
    sleep 2; shot iphone-reminder-banner-2
  fi
  xcrun simctl spawn "$UDID" log show --last 5m --style compact --predicate 'subsystem == "com.apple.UserNotifications" OR process == "usernoted" OR (process == "App" AND eventMessage CONTAINS[c] "notification")' 2>/dev/null | tail -40 > "$OUT/reminder-syslog.txt" || true
  log "  سجل النظام للإشعارات: $(wc -l < "$OUT/reminder-syslog.txt" 2>/dev/null) سطرًا"; tail -20 "$OUT/reminder-syslog.txt" 2>/dev/null
  relaunch
fi
# ويدجت «ختمتي اليوم» (آيفون ٤ أ): المحاكي لا يضع ويدجت على الشاشة الرئيسية آليًا، فيرسمه التطبيق نفسه بمقاساته
# الأربعة صورًا (KhatmaWidgetView نفسه الذي في الامتداد) بأمثلة الحال، وبما أرسلته الصفحة فعلًا (ختمة الورد أعلاه)
go widgetstate 1; cat "$(docs)/shot-state.txt" 2>/dev/null > "$OUT/widget-state.json"; log "  حال الويدجت: $(cat "$OUT/widget-state.json" 2>/dev/null)"
if grep -q '"stored":true' "$OUT/widget-state.json" 2>/dev/null; then log "  ✓ حفظ التطبيق حال الويدجت"; else log "  ✗ لم يحفظ التطبيق حال الويدجت"; fi
if grep -q '"shared":true' "$OUT/widget-state.json" 2>/dev/null; then log "  ✓ المكان المشترك بين التطبيق والويدجت متاح"; else log "  ✗ المكان المشترك غير متاح في نسخة المحاكي (يُفحص على آيفون حقيقي)"; fi
# «آية اليوم» (آيفون ٤ ب): حفظ التطبيق ألوانه وروايته، والآيات وخطّاها مضمَّنة
if grep -q '"ayahStored":true' "$OUT/widget-state.json" 2>/dev/null; then log "  ✓ حفظ التطبيق حال «آية اليوم»"; else log "  ✗ لم يحفظ التطبيق حال «آية اليوم»"; fi
if grep -q '"ayahCount":47' "$OUT/widget-state.json" 2>/dev/null && ! grep -qE '"fonts":\[(""|"[^"]*","")' "$OUT/widget-state.json" 2>/dev/null; then log "  ✓ الآيات الـ٤٧ وخطّا المصحف في التطبيق"; else log "  ✗ الآيات أو خطّا المصحف ناقصة"; fi
go "widgets?device=iphone" 1; widgets_copy iphone
# الضغط على الويدجت: رابطه نفسه يفتح صفحة الورد، ثم تبويب «الختمة»
go "widgetopen?type=wird" 5; log "  رابط الورد: $(cat "$(docs)/shot-state.txt" 2>/dev/null)"; shot iphone-widget-open-wird
relaunch
go "widgetopen?type=khatma" 5; shot iphone-widget-open-khatma
relaunch
# «آية اليوم» (آيفون ٤ ب): رابطه يفتح صفحة آية الكرسي (البقرة ٢٥٥ = آية حفص ٢٦١ من ٠) ويميّزها
go "widgetopen?type=ayah:261" 5; log "  رابط الآية: $(cat "$(docs)/shot-state.txt" 2>/dev/null)"; shot iphone-widget-open-ayah
relaunch
go "bg?v=gray" 1; relaunch
shot iphone-mushaf-dark
go chrome 2; shot iphone-chrome-dark
go settings; shot iphone-settings-dark
go home 1
if rotate "Rotate Left"; then
  # بعد التدوير يُعاد فتح التطبيق: لقطة ما قبل استقرار التدوير قد تخرج مائلة (٢٠٢٦-١٢-١٦)
  relaunch; wide iphone-landscape
  go chrome 2; wide iphone-landscape-chrome
  rotate "Rotate Right" >/dev/null
fi
xcrun simctl shutdown "$UDID"

# ---------- الآيباد ----------
IPAD=$(devtype '^iPad Air 11-inch'); [ -n "$IPAD" ] || IPAD=$(devtype '^iPad Air')
boot "iPad" "$IPAD" ipad
shot ipad-portrait
# ويدجت «ختمتي اليوم» بمقاسات الآيباد (آيفون ٤ أ)
go "widgets?device=ipad" 1; widgets_copy ipad
go settings; shot ipad-settings
go home 1
if rotate "Rotate Left"; then
  relaunch; wide ipad-landscape
  go chrome 2; wide ipad-landscape-chrome
  go "bg?v=gray" 1; relaunch; wide ipad-landscape-dark
  rotate "Rotate Right" >/dev/null && relaunch
fi
# سؤال إذن «الإضافة إلى الصور» عند أول «حفظ في الصور» (آيفون ٣ ب). آخر الجولة: يبقى فوق التطبيق
go share 5; go save 3; shot ipad-save-permission
xcrun simctl shutdown "$UDID"

ls -1 "$OUT"
# لقطات الآيفون الأساسية كلها، وإلا فشل الفحص (لا يُعد ناجحًا بلا صور)
for n in iphone-mushaf-light iphone-settings-light iphone-mushaf-dark ipad-portrait iphone-widget-three-medium iphone-widget-ayah-kursi-medium; do
  [ -s "$OUT/$n.png" ] || { echo "ناقصة: $n"; exit 1; }
done
# لا كلمات ناقصة من صفحات المصحف في محرك الآيفون (٢٠٢٦-١٢-٣٠)
node "$(dirname "$0")/check-mushaf.mjs" "$OUT/iphone-mushaf-light.png" "$OUT/iphone-mushaf-dark.png" "$OUT/ipad-portrait.png"
