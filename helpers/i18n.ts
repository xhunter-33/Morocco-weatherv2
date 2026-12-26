export type AppLanguage = "en" | "fr" | "ar" | "zgh" | "es" | "de";

export const languageOptions: { value: AppLanguage; label: string; nativeLabel: string; beta?: boolean; dir: "ltr" | "rtl" }[] = [
  { value: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { value: "fr", label: "French", nativeLabel: "Français", dir: "ltr" },
  { value: "ar", label: "Arabic", nativeLabel: "العربية", dir: "rtl" },
  { value: "zgh", label: "Tamazight", nativeLabel: "ⵜⴰⵎⴰⵣⵉⵖⵜ", beta: true, dir: "ltr" },
  { value: "es", label: "Spanish", nativeLabel: "Español", dir: "ltr" },
  { value: "de", label: "German", nativeLabel: "Deutsch", dir: "ltr" },
];

const translations: Record<AppLanguage, Record<string, string>> = {
  en: {},
  fr: {
    "No data":"Aucune donnée","Loading…":"Chargement…","GFS fallback":"Secours GFS","GFS fallback unavailable":"Secours GFS indisponible",
    "Settings":"Paramètres","How it works":"Fonctionnement","Language":"Langue","Choose the interface language":"Choisissez la langue de l’interface",
    "Forecast model":"Modèle de prévision","All options below have global coverage including Morocco":"Toutes les options couvrent le monde entier, y compris le Maroc",
    "Appearance":"Apparence","Choose the most comfortable display":"Choisissez l’affichage le plus confortable",
    "Dark · easy on the eyes":"Sombre · reposant pour les yeux","Light · daylight":"Clair · lumière du jour",
    "Temperature":"Température","Choose how temperatures are displayed":"Choisissez l’unité de température",
    "Wind speed":"Vitesse du vent","Measurement for wind readings":"Unité de mesure du vent",
    "Precipitation":"Précipitations","Precipitation amount units":"Unité des précipitations",
    "Clock format":"Format de l’heure","Local forecast time display":"Heure locale des prévisions",
    "Forecast timeline":"Période de prévision","How many upcoming hours to explore":"Nombre d’heures à afficher",
    "Reset all preferences":"Réinitialiser les préférences","Location access is requested by your browser. Your coordinates are sent to Open-Meteo to fetch the forecast and are not saved by Morocco WX; choose a city manually any time.":"L’accès à la position est demandé par votre navigateur. Vos coordonnées sont envoyées à Open-Meteo pour obtenir les prévisions et ne sont pas enregistrées par Morocco WX. Vous pouvez choisir une ville manuellement.",
    "LOCATION":"EMPLACEMENT","MODEL DETAILS":"DÉTAILS DU MODÈLE","Search Moroccan towns…":"Rechercher une ville marocaine…",
    "No Moroccan location found":"Aucun lieu marocain trouvé","WEATHER LAYER":"COUCHE MÉTÉO","Topo":"Relief","Satellite":"Satellite","Street":"Plan",
    "LOCAL FORECAST · SELECT LOCATION":"PRÉVISION LOCALE · CHOISIR UN LIEU","MODEL DATA":"DONNÉES DU MODÈLE","MODEL FORECAST":"PRÉVISION DU MODÈLE",
    "CONNECTING":"CONNEXION","UNAVAILABLE":"INDISPONIBLE","Help and guide":"Aide et guide","Refresh forecast":"Actualiser les prévisions",
    "Choose a Moroccan location":"Choisir un lieu au Maroc","Explore the forecast timeline":"Explorer la chronologie des prévisions",
    "Switch weather layers":"Changer de couche météo","Change the map":"Changer de carte","Understand the data":"Comprendre les données",
    "Choose a location below the map using the location selector or search for a Moroccan town. All results update to that exact point.":"Choisissez un lieu sous la carte ou recherchez une ville marocaine. Toutes les données sont mises à jour pour ce point précis.",
    "Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.":"Faites glisser le curseur horaire ou choisissez une heure. Les précipitations, la neige et le vent sont actualisés pour l’heure sélectionnée.",
    "Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.":"Choisissez une couche météo avec le bouton au-dessus de la carte. Les prévisions détaillées du point sélectionné sont actualisées. Seules les couches disposant d’une grille vérifiée sont affichées sur la carte.",
    "The geographic background can switch between topographic, satellite and street maps. Tap anywhere in Morocco to load a point forecast.":"Le fond de carte peut afficher le relief, le satellite ou le plan. Touchez un point au Maroc pour charger ses prévisions.",
    "Forecasts are model estimates, not guarantees. The timeline is a forecast, not live radar.":"Les prévisions sont des estimations de modèles, pas des garanties. La chronologie présente des prévisions et non un radar en direct."
  },
  ar: {
    "No data":"لا توجد بيانات","Loading…":"جارٍ التحميل…","GFS fallback":"مصدر احتياطي GFS","GFS fallback unavailable":"مصدر GFS الاحتياطي غير متاح",
    "Settings":"الإعدادات","How it works":"كيف يعمل التطبيق","Language":"اللغة","Choose the interface language":"اختر لغة الواجهة",
    "Forecast model":"نموذج التنبؤ","All options below have global coverage including Morocco":"جميع الخيارات أدناه تغطي العالم، بما في ذلك المغرب",
    "Appearance":"المظهر","Choose the most comfortable display":"اختر المظهر الأنسب لك","Dark · easy on the eyes":"داكن · مريح للعين","Light · daylight":"فاتح · مناسب للنهار",
    "Temperature":"درجة الحرارة","Choose how temperatures are displayed":"اختر وحدة عرض درجات الحرارة",
    "Wind speed":"سرعة الرياح","Measurement for wind readings":"وحدة قياس سرعة الرياح",
    "Precipitation":"التساقطات","Precipitation amount units":"وحدة قياس التساقطات",
    "Clock format":"تنسيق الوقت","Local forecast time display":"عرض التوقيت المحلي للتوقعات",
    "Forecast timeline":"الفترة الزمنية للتوقعات","How many upcoming hours to explore":"عدد الساعات القادمة المعروضة",
    "Reset all preferences":"إعادة ضبط جميع التفضيلات",
    "LOCATION":"الموقع","MODEL DETAILS":"تفاصيل النموذج","Search Moroccan towns…":"ابحث عن مدينة مغربية…",
    "No Moroccan location found":"لم يتم العثور على موقع مغربي","WEATHER LAYER":"طبقة الطقس","Topo":"طبوغرافي","Satellite":"قمر صناعي","Street":"شوارع",
    "LOCAL FORECAST · SELECT LOCATION":"توقعات محلية · اختر الموقع","MODEL DATA":"بيانات النموذج","MODEL FORECAST":"توقعات النموذج",
    "CONNECTING":"جارٍ الاتصال","UNAVAILABLE":"غير متاح","Help and guide":"المساعدة والدليل","Refresh forecast":"تحديث التوقعات",
    "Choose a Moroccan location":"اختر موقعاً في المغرب","Explore the forecast timeline":"استكشف الجدول الزمني للتوقعات",
    "Change the map":"تغيير الخريطة","Understand the data":"فهم البيانات",
    "Choose a location below the map using the location selector or search for a Moroccan town. All results update to that exact point.":"اختر موقعاً أسفل الخريطة أو ابحث عن مدينة مغربية. ستُحدَّث جميع النتائج وفق ذلك الموقع.",
    "Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.":"حرّك شريط الساعات أو اختر ساعة محددة. ستُحدَّث بيانات الأمطار والثلوج والرياح وفق الوقت المختار.",
    "Switch weather layers":"تبديل طبقات الطقس","Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.":"اختر طبقة الطقس من الزر أعلى الخريطة. تتغير توقعات الموقع التفصيلية حسب العنصر المختار. تُعرض على الخريطة الطبقات التي تتوفر لها بيانات شبكية موثوقة فقط.",
    "The geographic background can switch between topographic, satellite and street maps. Tap anywhere in Morocco to load a point forecast.":"يمكن التبديل بين خريطة التضاريس والأقمار الصناعية والشوارع. اضغط على أي نقطة في المغرب لعرض توقعاتها.",
    "Forecasts are model estimates, not guarantees. The timeline is a forecast, not live radar.":"التوقعات ناتجة عن نماذج الطقس وليست ضماناً. الجدول يعرض توقعات وليس راداراً مباشراً."
  },
  zgh: {
    "No data":"ⵓⵔ ⵍⵍⵉⵏ ⵉⵙⴼⴽⴰ","Loading…":"ⴰⵙⴰⵍⵉ…","GFS fallback":"GFS ⴰⵙⵎⵓⵜⵜⵉ","GFS fallback unavailable":"GFS ⵓⵔ ⵉⵎⵎⵓⵏ",
    "Language":"ⵜⵓⵜⵍⴰⵢⵜ","Settings":"ⵉⵙⵖⴰⵡⴰⵏ","Temperature":"ⵜⴰⵙⵎⵉⴷⵜ","Wind speed":"ⴰⵙⵎⵎⵉⴹ","Precipitation":"ⴰⵏⵥⴰⵕ",
    "LOCATION":"ⴰⴷⵖⴰⵔ","MODEL DETAILS":"ⵉⵙⴰⵍⵉⵏ ⵏ ⵓⵎⵓⴷⵉⵍ","WEATHER LAYER":"ⵜⴰⵍⵖⴰ ⵏ ⵡⴰⵏⵥⴰⵕ"
  },
  es: {
    "No data":"Sin datos","Loading…":"Cargando…","GFS fallback":"Alternativa GFS","GFS fallback unavailable":"Alternativa GFS no disponible",
    "Settings":"Ajustes","How it works":"Cómo funciona","Language":"Idioma","Choose the interface language":"Elige el idioma de la interfaz",
    "Forecast model":"Modelo de pronóstico","All options below have global coverage including Morocco":"Todas las opciones tienen cobertura mundial, incluido Marruecos",
    "Appearance":"Apariencia","Choose the most comfortable display":"Elige la apariencia más cómoda","Dark · easy on the eyes":"Oscuro · cómodo para la vista","Light · daylight":"Claro · para el día",
    "Temperature":"Temperatura","Choose how temperatures are displayed":"Elige cómo mostrar la temperatura",
    "Wind speed":"Velocidad del viento","Measurement for wind readings":"Unidad para medir el viento",
    "Precipitation":"Precipitación","Precipitation amount units":"Unidades de precipitación",
    "Clock format":"Formato de hora","Local forecast time display":"Hora local del pronóstico",
    "Forecast timeline":"Periodo del pronóstico","How many upcoming hours to explore":"Cuántas horas futuras mostrar",
    "Reset all preferences":"Restablecer preferencias","LOCATION":"UBICACIÓN","MODEL DETAILS":"DETALLES DEL MODELO",
    "Search Moroccan towns…":"Buscar localidades marroquíes…","No Moroccan location found":"No se encontró ninguna localidad marroquí",
    "WEATHER LAYER":"CAPA METEOROLÓGICA","Topo":"Topográfico","Satellite":"Satélite","Street":"Calles",
    "LOCAL FORECAST · SELECT LOCATION":"PRONÓSTICO LOCAL · ELEGIR UBICACIÓN","MODEL DATA":"DATOS DEL MODELO","MODEL FORECAST":"PRONÓSTICO DEL MODELO",
    "CONNECTING":"CONECTANDO","UNAVAILABLE":"NO DISPONIBLE","Help and guide":"Ayuda y guía","Refresh forecast":"Actualizar pronóstico",
    "Choose a Moroccan location":"Elige una ubicación de Marruecos","Explore the forecast timeline":"Explora la línea temporal del pronóstico",
    "Switch weather layers":"Cambiar capas meteorológicas","Change the map":"Cambiar el mapa","Understand the data":"Entender los datos",
    "Choose a location below the map using the location selector or search for a Moroccan town. All results update to that exact point.":"Elige una ubicación debajo del mapa o busca una localidad marroquí. Todos los resultados se actualizan para ese punto.",
    "Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.":"Mueve el control horario o toca una hora. La lluvia, la nieve y el viento se actualizan para ese momento.",
    "Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.":"Elige una capa meteorológica con el botón situado sobre el mapa. El pronóstico detallado se actualiza. Solo las capas con datos de cuadrícula verificados aparecen en el mapa.",
    "The geographic background can switch between topographic, satellite and street maps. Tap anywhere in Morocco to load a point forecast.":"Puedes cambiar el fondo entre mapa topográfico, satélite y calles. Toca cualquier punto de Marruecos para cargar su pronóstico.",
    "Forecasts are model estimates, not guarantees. The timeline is a forecast, not live radar.":"Los pronósticos son estimaciones de modelos, no garantías. La línea temporal muestra pronósticos, no un radar en directo."
  },
  de: {
    "No data":"Keine Daten","Loading…":"Wird geladen…","GFS fallback":"GFS-Ersatzdaten","GFS fallback unavailable":"GFS-Ersatzdaten nicht verfügbar",
    "Settings":"Einstellungen","How it works":"So funktioniert es","Language":"Sprache","Choose the interface language":"Sprache der Oberfläche auswählen",
    "Forecast model":"Vorhersagemodell","All options below have global coverage including Morocco":"Alle Optionen decken weltweit auch Marokko ab",
    "Appearance":"Darstellung","Choose the most comfortable display":"Wähle die angenehmste Darstellung","Dark · easy on the eyes":"Dunkel · augenschonend","Light · daylight":"Hell · Tageslicht",
    "Temperature":"Temperatur","Choose how temperatures are displayed":"Temperatureinheit auswählen",
    "Wind speed":"Windgeschwindigkeit","Measurement for wind readings":"Einheit für Windmessungen",
    "Precipitation":"Niederschlag","Precipitation amount units":"Niederschlagseinheit",
    "Clock format":"Zeitformat","Local forecast time display":"Ortszeit der Vorhersage",
    "Forecast timeline":"Vorhersagezeitraum","How many upcoming hours to explore":"Anzahl der angezeigten kommenden Stunden",
    "Reset all preferences":"Alle Einstellungen zurücksetzen","LOCATION":"STANDORT","MODEL DETAILS":"MODELLDETAILS",
    "Search Moroccan towns…":"Marokkanische Orte suchen…","No Moroccan location found":"Kein marokkanischer Ort gefunden",
    "WEATHER LAYER":"WETTEREBENE","Topo":"Topografisch","Satellite":"Satellit","Street":"Straßenkarte",
    "LOCAL FORECAST · SELECT LOCATION":"LOKALE VORHERSAGE · STANDORT WÄHLEN","MODEL DATA":"MODELLDATEN","MODEL FORECAST":"MODELLVORHERSAGE",
    "CONNECTING":"VERBINDEN","UNAVAILABLE":"NICHT VERFÜGBAR","Help and guide":"Hilfe und Anleitung","Refresh forecast":"Vorhersage aktualisieren",
    "Choose a Moroccan location":"Einen Ort in Marokko wählen","Explore the forecast timeline":"Vorhersage-Zeitachse erkunden",
    "Switch weather layers":"Wetterebenen wechseln","Change the map":"Karte ändern","Understand the data":"Daten verstehen",
    "Choose a location below the map using the location selector or search for a Moroccan town. All results update to that exact point.":"Wähle unter der Karte einen Ort aus oder suche nach einer marokkanischen Stadt. Alle Ergebnisse beziehen sich auf diesen Punkt.",
    "Drag the hourly slider or tap one of the hour shortcuts. Rain, snow, wind and the selected weather value update for that forecast time.":"Bewege den Stundenregler oder wähle eine Stunde. Regen, Schnee und Wind werden für diesen Vorhersagezeitpunkt aktualisiert.",
    "Choose a weather layer from the button above the map. The detailed point forecast below updates to the selected variable. Only layers with a verified gridded feed are drawn over the map.":"Wähle über die Schaltfläche oberhalb der Karte eine Wetterebene. Die Detailvorhersage wird aktualisiert. Nur Ebenen mit verifizierten Rasterdaten werden auf der Karte dargestellt.",
    "The geographic background can switch between topographic, satellite and street maps. Tap anywhere in Morocco to load a point forecast.":"Wechsle zwischen topografischer Karte, Satellit und Straßenkarte. Tippe in Marokko auf einen Punkt, um eine Vorhersage zu laden.",
    "Forecasts are model estimates, not guarantees. The timeline is a forecast, not live radar.":"Vorhersagen sind Modellschätzungen, keine Garantien. Die Zeitleiste zeigt eine Vorhersage und kein Live-Radar."
  }
};


const weatherTranslations: Record<AppLanguage, Record<string, string>> = {
  en: {},
  fr: {
    "Rain":"Pluie","Snow":"Neige","Wind":"Vent","Gusts":"Rafales","Precipitation (mm)":"Précipitations (mm)","Hourly precipitation":"Précipitations horaires","Hourly precipitation analysis":"Analyse des précipitations horaires","FIRST 24 HOURS":"PREMIÈRES 24 HEURES","EXTENDED":"PÉRIODE ÉTENDUE","Next 5 days":"5 prochains jours","Low precipitation":"Faibles précipitations","Atmospheric analysis":"Analyse atmosphérique","MODEL DIAGNOSTICS":"DIAGNOSTICS DU MODÈLE","Sea-level pressure":"Pression au niveau de la mer","Relative humidity":"Humidité relative","Dew point":"Point de rosée","CAPE":"CAPE","CIN":"CIN","Lifted index":"Indice de soulèvement","Freezing level":"Niveau de congélation","Visibility":"Visibilité","Ensemble outlook":"Prévisions d’ensemble","PROBABILISTIC GUIDANCE":"INDICATIONS PROBABILISTES","Precipitation chance":"Probabilité de précipitations","Snow chance":"Probabilité de neige","Below 0°C":"Sous 0 °C","Locate me":"Me localiser","Forecast unavailable":"Prévisions indisponibles","Loading forecast…":"Chargement des prévisions…","NO DATA":"AUCUNE DONNÉE","MODEL FORECAST":"PRÉVISION DU MODÈLE","DEVICE LOCATION":"POSITION DE L’APPAREIL","Official Morocco weather alerts":"Alertes météo officielles du Maroc","Open live DGM general vigilance ↗":"Ouvrir la vigilance générale de la DGM ↗","Rainfall":"Pluie","Cloud cover":"Couverture nuageuse","Temperature":"Température","Pressure":"Pression"
  },
  ar: {
    "Rain":"الأمطار","Snow":"الثلوج","Wind":"الرياح","Gusts":"هبات الرياح","Precipitation (mm)":"التساقطات (مم)","Hourly precipitation":"التساقطات بالساعة","Hourly precipitation analysis":"تحليل التساقطات بالساعة","FIRST 24 HOURS":"أول 24 ساعة","EXTENDED":"توقعات ممتدة","Next 5 days":"الأيام الخمسة القادمة","Low precipitation":"تساقطات ضعيفة","Atmospheric analysis":"تحليل الغلاف الجوي","MODEL DIAGNOSTICS":"تشخيصات النموذج","Sea-level pressure":"الضغط عند مستوى سطح البحر","Relative humidity":"الرطوبة النسبية","Dew point":"نقطة الندى","CAPE":"طاقة الحمل الحراري المتاحة (CAPE)","CIN":"تثبيط الحمل الحراري (CIN)","Lifted index":"مؤشر الرفع","Freezing level":"مستوى التجمد","Visibility":"مدى الرؤية","Ensemble outlook":"توقعات النماذج التجميعية","PROBABILISTIC GUIDANCE":"إرشادات احتمالية","Precipitation chance":"احتمال التساقطات","Snow chance":"احتمال تساقط الثلوج","Below 0°C":"أقل من 0°م","Locate me":"تحديد موقعي","Forecast unavailable":"التوقعات غير متاحة","Loading forecast…":"جارٍ تحميل التوقعات…","NO DATA":"لا توجد بيانات","DEVICE LOCATION":"موقع الجهاز","Official Morocco weather alerts":"النشرات والإنذارات الجوية الرسمية بالمغرب","Open live DGM general vigilance ↗":"فتح نشرة اليقظة العامة للأرصاد الجوية ↗","Rainfall":"الأمطار","Cloud cover":"الغطاء السحابي","Pressure":"الضغط"
  },
  zgh: {
    "Rain":"ⴰⵏⵥⴰⵕ","Snow":"ⴰⴷⴼⴼⵓ","Wind":"ⴰⵙⵎⵎⵉⴹ","Temperature":"ⵜⴰⵙⵎⵉⴷⵜ","Precipitation (mm)":"ⴰⵏⵥⴰⵕ (mm)","Hourly precipitation":"ⴰⵏⵥⴰⵕ ⵙ ⵜⵙⵔⴰⴳⵜ","Next 5 days":"ⵉⵎⵍⴰⵙ ⵉⵎⵍⴰⵙⵏ ⵉⵏⵏⴰⵢⵏ","Relative humidity":"ⵜⴰⵔⵡⵉⵜ ⵜⴰⵎⴰⴳⵓⵜ","Visibility":"ⵜⵉⵏⵉⵜ"
  },
  es: {
    "Rain":"Lluvia","Snow":"Nieve","Wind":"Viento","Gusts":"Ráfagas","Precipitation (mm)":"Precipitación (mm)","Hourly precipitation":"Precipitación por hora","Hourly precipitation analysis":"Análisis de precipitación por hora","FIRST 24 HOURS":"PRIMERAS 24 HORAS","EXTENDED":"AMPLIADO","Next 5 days":"Próximos 5 días","Low precipitation":"Precipitación baja","Atmospheric analysis":"Análisis atmosférico","MODEL DIAGNOSTICS":"DIAGNÓSTICO DEL MODELO","Sea-level pressure":"Presión a nivel del mar","Relative humidity":"Humedad relativa","Dew point":"Punto de rocío","Lifted index":"Índice de elevación","Freezing level":"Nivel de congelación","Visibility":"Visibilidad","Ensemble outlook":"Perspectiva de conjunto","PROBABILISTIC GUIDANCE":"ORIENTACIÓN PROBABILÍSTICA","Precipitation chance":"Probabilidad de precipitación","Snow chance":"Probabilidad de nieve","Below 0°C":"Por debajo de 0 °C","Locate me":"Ubicarme","Forecast unavailable":"Pronóstico no disponible","Loading forecast…":"Cargando pronóstico…","NO DATA":"SIN DATOS","DEVICE LOCATION":"UBICACIÓN DEL DISPOSITIVO","Official Morocco weather alerts":"Alertas meteorológicas oficiales de Marruecos","Open live DGM general vigilance ↗":"Abrir vigilancia general de la DGM ↗","Rainfall":"Lluvia","Cloud cover":"Cobertura nubosa","Pressure":"Presión"
  },
  de: {
    "Rain":"Regen","Snow":"Schnee","Wind":"Wind","Gusts":"Böen","Precipitation (mm)":"Niederschlag (mm)","Hourly precipitation":"Stündlicher Niederschlag","Hourly precipitation analysis":"Analyse des stündlichen Niederschlags","FIRST 24 HOURS":"ERSTE 24 STUNDEN","EXTENDED":"ERWEITERT","Next 5 days":"Nächste 5 Tage","Low precipitation":"Geringer Niederschlag","Atmospheric analysis":"Atmosphärische Analyse","MODEL DIAGNOSTICS":"MODELLDIAGNOSTIK","Sea-level pressure":"Luftdruck auf Meereshöhe","Relative humidity":"Relative Luftfeuchtigkeit","Dew point":"Taupunkt","Lifted index":"Lifted Index","Freezing level":"Gefriergrenze","Visibility":"Sichtweite","Ensemble outlook":"Ensemble-Ausblick","PROBABILISTIC GUIDANCE":"PROBABILISTISCHE ORIENTIERUNG","Precipitation chance":"Niederschlagswahrscheinlichkeit","Snow chance":"Schneewahrscheinlichkeit","Below 0°C":"Unter 0 °C","Locate me":"Meinen Standort finden","Forecast unavailable":"Vorhersage nicht verfügbar","Loading forecast…":"Vorhersage wird geladen…","NO DATA":"KEINE DATEN","DEVICE LOCATION":"GERÄTESTANDORT","Official Morocco weather alerts":"Offizielle Wetterwarnungen für Marokko","Open live DGM general vigilance ↗":"Offizielle DGM-Wetterwarnungen öffnen ↗","Rainfall":"Regen","Cloud cover":"Bewölkung","Pressure":"Luftdruck"
  }
};

export function translate(language: AppLanguage, key: string): string {
  return translations[language][key] ?? weatherTranslations[language][key] ?? key;
}
