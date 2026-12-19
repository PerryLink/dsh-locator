<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-dark.svg">
  <img src="https://raw.githubusercontent.com/PerryLink/dsh-locator/main/docs/assets/dsh-locator-hero-en-light.svg" width="100%" alt="dsh-locator 0.24.7: नाम याद है तो नाम खोजें, बात याद है तो सामग्री खोजें; डिफ़ॉल्ट रूप से पाँच पढ़ने वाले टूल (locator_find, locator_read और locator_status निवासी; locator_resolve और locator_cite विलंबित लोडिंग के साथ) और प्रशासनिक टूल केवल enableAdminTools: true के साथ">
</picture>

# 🔎 dsh-locator

वर्तमान संस्करण: `0.24.7`।

**नाम याद है तो नाम से खोजें, बात याद है तो सामग्री से खोजें; फिर फ़ाइल खोलें या उसी बातचीत पर वापस जाएँ।**

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) के लिए पूरे डिस्क की फ़ाइल खोज, **अपने ही इंडेक्स** के साथ: Everything इंस्टॉल करने की ज़रूरत नहीं, `es.exe` पर निर्भरता नहीं, Windows / macOS / Linux पर एक ही टूल और एक ही पैनल।

अंतिम सत्यापन: DeepSeek Harness `dsh-v0.3.0-rc.4` (Linux/WSL पर लाइव Web प्रोफ़ाइल; DSH checkout HEAD `9e7a0955`, rc.4 + master commits; 2026-12-19)।

[![npm version](https://img.shields.io/npm/v/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![npm downloads](https://img.shields.io/npm/dm/dsh-locator)](https://www.npmjs.com/package/dsh-locator)
[![CI](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml/badge.svg)](https://github.com/PerryLink/dsh-locator/actions/workflows/ci.yml)
[![version](https://img.shields.io/github/v/tag/PerryLink/dsh-locator?label=version)](https://github.com/PerryLink/dsh-locator/releases)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E22.19%20%7C%7C%20%3E%3D24-brightgreen.svg)](#संस्करण-और-संगतता)

[简体中文](README.md) · [English](README.en.md) · [Español](README.es.md) · [Português](README.pt.md) · [हिन्दी](README.hi.md)

```sh
# npm (0.23.x–0.24.6 npm पर कभी प्रकाशित नहीं हुए; 0.24.7 0.22.3 के बाद पहला npm रिलीज़ है)
dsh plugin --profile web add dsh-locator@0.24.7

# या GitHub Release tarball (v0.24.6 की release assets प्रतिस्थापित हैं)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.7/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

</div>

> आधिकारिक रिपॉज़िटरी: [GitHub `PerryLink/dsh-locator`](https://github.com/PerryLink/dsh-locator); Gitee और GitCode सिंक किए गए मिरर हैं और GitHub अंतिम स्रोत है। यह [DSH प्लगइन परिवार](https://github.com/PerryLink) (Apache-2.0) का हिस्सा है और [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) में सूचीबद्ध है।

यह पृष्ठ सारांश है; पूरा दस्तावेज़ अंग्रेज़ी में `docs/` में है (इंस्टॉलेशन, कॉन्फ़िगरेशन, एजेंट अनुबंध, CLI/MCP, प्रदर्शन और समस्या निवारण)।

## एक नज़र में

| क्षमता | कैसे उपयोग करें |
|---|---|
| फ़ाइल नाम / पथ | `locator_find` (`mode: 'name'` या `'auto'`), या पैनल का डिफ़ॉल्ट मोड |
| फ़ाइल सामग्री | `locator_find` (`mode: 'body'`/`'auto'`), या पैनल का **सामग्री** स्कोप |
| DSH सत्र संदेश | वही टूल; परिणामों में `sessionId`/`messageId`/`eventRef` होते हैं और पैनल बातचीत पर लौटता है |
| कोड सिंबल | `locator_find` (`mode: 'symbol'`/`'auto'`); `legacyTools: true` के साथ `locator_outline`/`locator_repo_map` भी |
| प्रोग्रामैटिक एक्सेस | केवल-पढ़ने वाला HTTP `/dsh-locator/v1/*`, CLI `dsh-locator` और `dsh-locator-mcp` |

इंडेक्स पूरी तरह स्थानीय है: कोई नेटवर्क कॉल नहीं, टेलीमेट्री नहीं, अपलोड नहीं; प्लगइन इंडेक्स की गई फ़ाइलों को कभी नहीं बदलता, हटाता या स्थानांतरित करता।

<a id="एजेंट-सतह"></a>
<a id="31-एजेंट-सतह-0232"></a>

## एजेंट सतह: 5 डिफ़ॉल्ट पढ़ने वाले टूल

डिफ़ॉल्ट रूप से पाँच पढ़ने वाले टूल पंजीकृत होते हैं: `locator_find`, `locator_read` और `locator_status` निवासी घोषणाएँ हैं; `locator_resolve` और `locator_cite` डिफ़ॉल्ट रूप से पंजीकृत हैं पर विलंबित लोडिंग (`deferLoading`) के साथ आते हैं। `locator_admin` और `capability_*` केवल तब पंजीकृत होते हैं जब प्रोफ़ाइल में `enableAdminTools: true` हो (`locator_admin` विलंबित रहता है)।

| टूल | डिफ़ॉल्ट | निवासी / विलंबित | कार्य |
|---|---|---|---|
| `locator_find` | हाँ | निवासी | एकमात्र खोज प्रवेश: `mode auto\|name\|body\|symbol`, `kinds[]`, `where{}`, `scope`, `cursor`, `detail`, `count`, `includeArchived`; `auto` नाम/सामग्री/सिंबल स्रोतों को मिलाकर डुप्लिकेट हटाता है |
| `locator_read` | हाँ | निवासी | `ref` / `refs[]` / `path` को `meta`, `excerpt` या `quote` के रूप में पढ़ता है |
| `locator_status` | हाँ | निवासी | इंडेक्स/सामग्री स्थिति; डिफ़ॉल्ट `brief`, इंजन चेतावनी सहित |
| `locator_resolve` | हाँ | विलंबित (`deferLoading`) | सिंबल या फ़ाइल संदर्भ हल करता है और मेटाडेटा, ताज़गी, अनुमतियाँ व स्थिति लौटाता है |
| `locator_cite` | हाँ | विलंबित (`deferLoading`) | एक या अधिक संदर्भों के लिए उद्धरण एनवेलप बनाता है |
| `locator_admin` | नहीं (`enableAdminTools: true`) | विलंबित (`deferLoading`) | `rebuild`, `reindex`, `export` |
| `capability_search` / `capability_preflight` | नहीं (`enableAdminTools: true`) | — (एडमिन फ़्लैग के साथ पंजीकृत) | टूल/स्किल खोज एडाप्टर; फ़ाइलें इंडेक्स नहीं करते |

- एक ही एनवेलप (`apiVersion 2026-11`), 12 बंद त्रुटि कोड, अपारदर्शी कर्सर और प्रति-कॉल बजट।
- पुराने पढ़ने वाले टूल (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`) डिफ़ॉल्ट रूप से **पंजीकृत नहीं** होते; प्रोफ़ाइल में `legacyTools: true` से वापस आते हैं। `locator_resolve` और `locator_cite` पुराने नहीं हैं: वे डिफ़ॉल्ट रूप से विलंबित लोडिंग के साथ पंजीकृत होते हैं।
- प्रशासनिक टूल (`locator_admin`, `capability_*` और पुराने `locator_rebuild`/`locator_reindex`/`locator_export`/`locator_explore`, जिनके लिए `legacyTools: true` भी आवश्यक है) डिफ़ॉल्ट रूप से पंजीकृत नहीं होते; `enableAdminTools: true` से खुलते हैं (`locator_admin` विलंबित रहता है)।
- पूरा अनुबंध: [docs/agent.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/agent.md)।

## त्वरित इंस्टॉल

```sh
# npm (0.23.x–0.24.6 npm पर कभी प्रकाशित नहीं हुए; 0.24.7 0.22.3 के बाद पहला npm रिलीज़ है)
dsh plugin --profile web add dsh-locator@0.24.7

# या GitHub Release tarball (v0.24.6 की release assets प्रतिस्थापित हैं)
curl -L -o dsh-locator-0.24.7.tgz https://github.com/PerryLink/dsh-locator/releases/download/v0.24.7/dsh-locator-0.24.7.tgz
dsh plugin --profile web add ./dsh-locator-0.24.7.tgz
```

- रिलीज़ के दिन सटीक संस्करण पिन करें: `minimumReleaseAge` या धीमे npm मिरर के कारण `@latest` पिछला संस्करण ला सकता है; npm पर `dsh-locator@0.24.7` या ऑफ़लाइन/धीमे मिरर पर ऊपर दिया `v0.24.7` tarball इस्तेमाल करें।
- `0.23.x`–`0.24.6` npm पर कभी प्रकाशित नहीं हुए; **`0.24.7` `0.22.3` के बाद पहला npm रिलीज़ है**। रिलीज़ वर्कफ़्लो के बाहर बनाए गए `v0.24.6` GitHub Release की assets (उसके macOS इंजन `CGO_ENABLED=0` के kqueue fallback थे, release-grade नहीं) को रिलीज़ वर्कफ़्लो द्वारा tag से बनाई गई `v0.24.7` assets ने प्रतिस्थापित कर दिया है; `v0.24.6` रिलीज़ सुरक्षित रखी गई है और superseded चिह्नित है।
- अन्य तरीके (GitHub main, `sha256sums.txt` के साथ GitHub Release tarball, स्रोत से) और सत्यापन सूची [docs/install.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/install.md) में।
- चल रहे Web प्रोफ़ाइल में इंस्टॉल के बाद पेज रीलोड करें (`F5`); headless/TUI प्रोफ़ाइल को केवल टूल मिलते हैं।
- अनइंस्टॉल करने पर स्टेट डायरेक्टरी नहीं हटती (वह कैश है): [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md#uninstall-residue)।

## पहला रन

| प्लेटफ़ॉर्म | डिफ़ॉल्ट स्टेट डायरेक्टरी |
|---|---|
| Windows | `%LOCALAPPDATA%` के अंदर `dsh-locator` फ़ोल्डर |
| macOS | `~/Library/Application Support/dsh-locator` |
| Linux | `$XDG_CACHE_HOME/dsh-locator` या `~/.cache/dsh-locator` |

पहले स्कैन के दौरान भी खोज उत्तर देती है (आंशिक परिणाम `indexing: true` के साथ)। सामग्री इंडेक्स आलसी है: पहली सामग्री खोज निर्माण शुरू करती है, जो बड़े होम डायरेक्टरी पर लगभग **4–5 मिनट** लेता है और **कई GB** जगह ले सकता है (बॉडी बजट का लगभग 3×)।

## प्रदर्शन और संसाधन

नवीनतम माप (0.21.1/0.22.x, 2026-11-21/22; 0.23.2 क्वेरी पथ नहीं बदलता): 0.48M प्रविष्टियों के लिए **35 MB** नाम स्नैपशॉट; सामान्य नाम क्वेरी **10.7 ms / 6.0 ms**; सामग्री कवरेज **99.9%**; 1.74 GB बॉडी के लिए **5.45 GB** `content.db`। निवासी घोषणाएँ (`locator_find`/`locator_read`/`locator_status`): **4,408 B** (CI सीमा ≤4,500 B, जो केवल इन तीन को कवर करती है; 0.23.0 मापन; 0.22: 4,136 B); `locator_resolve` और `locator_cite` डिफ़ॉल्ट रूप से विलंबित लोडिंग के साथ पंजीकृत हैं और उस बजट से बाहर हैं; `legacyTools: false` के साथ कुल लगभग **21 KB** (0.22: 54,764 B)।

तालिकाएँ, विधि और पुनरुत्पादन कमांड: [docs/performance.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/performance.md)।

## आवश्यक कॉन्फ़िगरेशन

```yaml
- id: dsh-locator
  name: dsh-locator
  config:
    roots: ['/home/me/Documents', '/home/me/notes']
    contentMaxTotalBytes: 2000000000
    legacyTools: false
    enableAdminTools: false
```

`roots`, `contentIndex`, `contentMaxTotalBytes`, `contentMaxFiles`, `notIndexed`/`notSearchable`/`notReadable`, `legacyTools`, `enableAdminTools` और `stateDir` सबसे अधिक उपयोग होने वाली कुंजियाँ हैं; सभी [docs/config.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/config.md) में।

## पैनल और समस्या निवारण

`Ctrl+Shift+F` पैनल खोलता है (same-origin रूट: `search`, `content`, `content/rebuild`, `combined`, `status`, `reveal`, `open`, `capabilities`, और नए `/v1/find|read|status`)। `Ctrl+F` बातचीत के भीतर खोज बार खोलता है।

सामान्य समस्याएँ (प्रोफ़ाइल रीसेट, Windows अपग्रेड में exe लॉक, `minimumReleaseAge` के कारण पुराना `@latest`, अनइंस्टॉल के बाद स्टेट डायरेक्टरी शेष, पहला निर्माण धीमा) चरण-दर-चरण [docs/troubleshooting.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/troubleshooting.md) और [docs/upgrade.md](https://github.com/PerryLink/dsh-locator/blob/main/docs/upgrade.md) में हैं। केवल-पढ़ने वाले निदान के लिए प्लगइन डायरेक्टरी से `node scripts/doctor.mjs --print-restore` चलाएँ: यह रिकवरी कमांड छापता है और प्रोफ़ाइल कभी नहीं बदलता; अंतिम सफल बूट `stateDir/last-good-profile.json` (दो रोटेशन सहित) में दर्ज होते हैं।

## सीमाएँ

- **reveal/open प्राधिकरण और उसकी शेष खिड़की।** प्राधिकरण `realpath` से रूट और लक्ष्य हल करता है; open पथ अतिरिक्त रूप से `O_NOFOLLOW` तथा inode/device सत्यापन का उपयोग करता है, और reveal spawn से पहले फिर से canonicalize करता है। प्लेटफ़ॉर्म फ़ाइल मैनेजर/डिफ़ॉल्ट opener अंतिम पथ स्वयं हल करता है, इसलिए adversarial समवर्ती प्रतिस्थापन में एक छोटी शेष खिड़की रहती है।
- **URL ताज़गी जाँचें (केवल `urlFreshness: true` होने पर) SSRF-सुरक्षित हैं।** लक्ष्य और हर redirect hop को केवल सार्वजनिक पते पर हल होना चाहिए; loopback/private/link-local/multicast/आरक्षित पते डिफ़ॉल्ट रूप से अस्वीकार होते हैं (`url-blocked-address`)। हमारी DNS जाँच और fetch resolution के बीच DNS rebinding की सैद्धांतिक खिड़की बनी रहती है; उच्च-संवेदनशील वातावरण में विकल्प बंद रखें।
- सामग्री खोज में टेक्स्ट फ़ाइलें, निकाले गए दस्तावेज़ (PDF/Word/Excel/PowerPoint/EPUB, डिफ़ॉल्ट रूप से सक्रिय) और DSH सत्र लॉग शामिल हैं। **छवियों से टेक्स्ट नहीं निकाला जाता** जब तक स्पष्ट OCR कमांड (`ocrCommand`) कॉन्फ़िगर न हो, और बिना टेक्स्ट-लेयर वाले PDF केवल उसी hook का उपयोग करते हैं।
- सामग्री बजट फ़ाइल की नवीनता से खर्च होता है, महत्व से नहीं; सीमा से आगे की फ़ाइलें खोजने योग्य नहीं होतीं (`truncated` true है)।
- इंडेक्स कॉन्फ़िगर किए गए रूट कवर करता है; यह फ़ाइलसिस्टम ड्राइवर नहीं है।
- Linux inotify प्रति निर्देशिका एक descriptor देखता है; सैकड़ों हज़ार निर्देशिकाओं वाला होम निर्देशिका कर्नेल सीमा पार कर सकता है। प्लगइन चेतावनी देता है और snapshot उपयोग योग्य रहता है।
- WSL द्वारा `/mnt/c` में लिखी फ़ाइलों पर Windows सूचनाएँ नहीं मिल सकतीं; उन रूट को स्पष्ट रूप से rebuild करें या धीमे unwatched-root refresh पर निर्भर रहें।
- नेटवर्क शेयर केवल तब स्कैन होते हैं जब सामान्य निर्देशिका की तरह पहुँच योग्य हों; SMB-विशिष्ट परिवर्तन फ़ीड नहीं है।
- सत्र सामग्री स्थानीय लॉग से आती है; जो संदेश अभी डिस्क पर नहीं लिखे गए वे खोजने योग्य नहीं हैं।
- एक ही `stateDir` साझा करने वाले दो DSH प्रक्रियाएँ engine lock से खराब होने से बचती हैं, पर अलग state निर्देशिकाएँ उपयोग करनी चाहिए।
- macOS भेजे गए बाइनरी में FSEvents इस्तेमाल करता है; `CGO_ENABLED=0` से बनी build kqueue पर चली जाती है, जो 4,096 निर्देशिकाओं तक सीमित है।
- पूरे corpus पर content regex जानबूझकर **नहीं** चलाई जाती (in-conversation find bar regex समर्थन करती है); regex मोड में panel content group को रोक देता है।

## सुरक्षा और गोपनीयता

- इंडेक्स स्थानीय है: नेटवर्क नहीं, टेलीमेट्री नहीं, अपलोड नहीं; इंडेक्स की गई फ़ाइलें कभी नहीं बदलता।
- POSIX पर स्टेट डायरेक्टरी `0700` और फ़ाइलें `0600` बनती हैं (Windows पर प्रोफ़ाइल ACL लागू)।
- `notReadable` कठोर पढ़ने की बाड़ है: `locator_read`/`locator_resolve`/`locator_cite` बाइट्स लौटाए बिना `scope-denied` उत्तर देते हैं।
- CLI और MCP डिज़ाइन से केवल-पढ़ने वाले हैं; MCP कभी `locator_admin` उजागर नहीं करता।

## संस्करण और संगतता

- Node `^22.19.0 || >=24.9.0`; DSH `>=0.2.1-rc.2 <0.3.0 || >=0.2.2-0 <0.3.0 || >=0.2.3-0 <0.3.0-0 || >=0.3.0-0 <0.4.0-0` (`package.json` में `engines` देखें)।
- चेंजलॉग: [CHANGELOG.md](CHANGELOG.md); अपग्रेड नोट्स मुख्य README में अंग्रेज़ी और चीनी में रखे जाते हैं।

## लाइसेंस

Apache-2.0।
