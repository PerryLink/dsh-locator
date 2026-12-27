# dsh-locator

[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE) [![DSH plugin](https://img.shields.io/badge/dsh--plugin-✅-green)](https://github.com/topics/dsh-plugin)

[简体中文](README.md) · [English](README.en.md) · [Español](README.es.md) · [Português](README.pt.md)

<!-- automd:compat -->
DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` · Node `>=24.9.0 <25 || >=26.13.1` · Cross-platform local disk index (Windows / macOS / Linux)
<!-- automd:compat -->

<!-- automd:npm-downloads -->
> npm कुल डाउनलोड: **17,856** (2026-11-09 से 2026-12-21, [आधिकारिक API](https://api.npmjs.org/downloads/point/2026-11-09:2026-12-21/dsh-locator); npm आधिकारिक गणना, CI/मिरर/बॉट सहित)
<!-- /automd:npm-downloads -->

## अवलोकन

`dsh-locator` अपने स्वयं के एम्बेडेड Go इंडेक्सिंग इंजन (`indexd`) का उपयोग करके [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) के लिए संपूर्ण-डिस्क, मिलीसेकंड फ़ाइल और सत्र खोज प्रदान करता है। इसे न तो Everything की आवश्यकता है और न ही `es.exe` की, और यह Windows, macOS, और Linux पर एकीकृत फ़ाइलनाम सूचकांक, पूर्ण-टेक्स्ट बॉडी खोज, DSH सत्र खोज, एजेंट टूल सतह और वेब ओवरले पैनल (`Ctrl+Shift+F`) प्रदान करता है।

- **फ़ोल्डर नहीं, फ़ाइलनाम याद रखें**: `glob` या `grep` से बार-बार वर्कस्पेस स्कैन करने के बजाय एक स्थायी स्थानीय फ़ाइलनाम/पथ सूचकांक को क्वेरी करें।
- **फ़ाइल या बातचीत नहीं, वाक्यांश याद रखें**: पूर्ण-टेक्स्ट बॉडी खोज और DSH सत्र लॉग लुकअप एक ही टूल और प्रतिक्रिया लिफ़ाफ़े को साझा करते हैं ताकि आप फ़ाइल खोल सकें या सीधे बातचीत पर लौट सकें।
- **स्वयं-निहित और ऑफ़लाइन**: शून्य बाहरी सेवा निर्भरता के साथ छह OS/आर्किटेक्चर लक्ष्यों के लिए पूर्वनिर्मित `indexd` बाइनरी और स्थानीय दस्तावेज़ पार्सर के साथ आता है।

![dsh-locator search flow](docs/assets/dsh-locator-flow-v5-light.svg)

## त्वरित प्रारंभ

DSH CLI के माध्यम से अपने वेब प्रोफ़ाइल में इंस्टॉल करें:

```sh
dsh plugin --profile web add dsh-locator
```

या [GitHub Releases](https://github.com/PerryLink/dsh-locator/releases) से रिलीज़ टारबॉल डाउनलोड करें और ऑफ़लाइन इंस्टॉल करें:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

DSH Web शुरू होने पर, खोज ओवरले खोलने के लिए `Ctrl+Shift+F` दबाएं, या किसी एजेंट से `locator_find` और `locator_read` के साथ फ़ाइलें और सत्र अंश खोजने को कहें। पूर्ण इंस्टॉलेशन विवरण के लिए [docs/install.md](docs/install.md) देखें।

## मुख्य क्षमताएं

| क्षमता | विवरण | प्रवेश बिंदु |
|---|---|---|
| फ़ाइलनाम और पथ खोज | मिलीसेकंड प्रतिक्रिया के साथ Everything-शैली क्वेरी सिंटैक्स (एक्सटेंशन, पथ, regex, आकार, mtime) | `locator_find` (`mode: 'name'` / `'auto'`) या वेब ओवरले डिफ़ॉल्ट मोड |
| फ़ाइल बॉडी पूर्ण-टेक्स्ट खोज | कोड, Markdown, PDF, DOCX और टेक्स्ट दस्तावेज़ों के लिए स्थानीय FTS सूचकांक (लेज़ी इंडेक्सिंग डिफ़ॉल्ट रूप से चालू) | `locator_find` (`mode: 'body'` / `'auto'`) या वेब पैनल **Content** स्कोप |
| DSH सत्र खोज | `sessionId` / `messageId` / `eventRef` एंकर के साथ पिछली DSH बातचीत खोजें | वही `locator_find` और `locator_read` टूल |
| सटीक पठन और उद्धरण | लक्षित पंक्ति श्रेणियाँ पढ़ें और प्रामाणिक फ़ाइल/सत्र संदर्भ उत्पन्न करें | `locator_read`, `locator_resolve`, `locator_cite` |
| वेब ओवरले और इन-सेशन खोज | वैश्विक `Ctrl+Shift+F` खोज पैनल और `Ctrl+F` इन-सेशन खोज बार | DSH Web `shell.overlay` स्लॉट |
| स्टैंडअलोन CLI और MCP सर्वर | टर्मिनल स्क्रिप्ट या बाहरी MCP क्लाइंट से उसी स्थानीय सूचकांक का पुनः उपयोग करें | `dsh-locator`, `dsh-locator-mcp` |

## यह कैसे काम करता है

`dsh-locator` एक TypeScript/Node प्लगइन होस्ट को `x64` और `arm64` दोनों पर `linux`, `win32`, और `darwin` के लिए संकलित बंडल किए गए Go डेमन (`indexd`) के साथ जोड़ता है। स्टार्टअप पर, प्लगइन होस्ट `indexd` बाइनरी लॉन्च करता है, कॉन्फ़िगर किए गए `roots` के अंतर्गत एक स्थायी फ़ाइलनाम सूचकांक और लेज़ी पूर्ण-टेक्स्ट सूचकांक बनाता है, और उन्हें मूल OS फ़ाइल वॉचर (Linux पर `inotify`, macOS पर `FSEvents`, Windows पर निर्देशिका वॉचर और वैकल्पिक `USN`) के माध्यम से अद्यतित रखता है।

![dsh-locator architecture](docs/assets/architecture.svg)

सभी एजेंट टूल और समान-मूल HTTP रूट एकीकृत `apiVersion 2026-11` लिफ़ाफ़े का उपयोग करते हैं। डिफ़ॉल्ट रूप से, केवल एक कॉम्पैक्ट केवल-पठन सतह पंजीकृत होती है ताकि रेज़िडेंट प्रॉम्प्ट बजट 4,408 B (CI गेट `<= 4,500 B`) पर बना रहे। बेंचमार्क और संसाधन प्रोफ़ाइल के लिए [docs/performance.md](docs/performance.md) देखें।

## कमांड, टूल और UI

### एजेंट टूल सतह (डिफ़ॉल्ट रूप से 5 पठन टूल)

| टूल | लोडिंग मोड | उद्देश्य |
|---|---|---|
| `locator_find` | रेज़िडेंट | एकीकृत फ़ाइलनाम, फ़ाइल बॉडी और DSH सत्र खोज (`mode: 'auto' \| 'name' \| 'body'`) |
| `locator_read` | रेज़िडेंट | पंक्ति श्रेणी या एंकर द्वारा फ़ाइल स्लाइस या मेल खाने वाले सत्र अंश पढ़ें |
| `locator_status` | रेज़िडेंट | सूचकांक स्वास्थ्य, सक्रिय रूट, दस्तावेज़ गणना और निदान की रिपोर्ट करें |
| `locator_resolve` | `deferLoading` | अस्पष्ट पथों या संदर्भों को प्रामाणिक पथों और मेटाडेटा में हल करें |
| `locator_cite` | `deferLoading` | सत्यापित फ़ाइल या सत्र हिट के लिए संरचित उद्धरण हैंडल उत्सर्जित करें |

जब तक `enableAdminTools: true` सेट न हो, एडमिन टूल (`locator_admin`, `capability_search`, `capability_preflight`) डिफ़ॉल्ट रूप से अपंजीकृत रहते हैं। जब तक `legacyTools: true` सेट न हो, पुराने टूल नाम (`locator_search`, `locator_outline`, `locator_symbol`, `locator_repo_map`, आदि) अपंजीकृत रहते हैं। पूर्ण स्कीमा [docs/agent.md](docs/agent.md) में प्रलेखित हैं।

### वेब UI और समान-मूल HTTP रूट

- **शॉर्टकट**: `Ctrl+Shift+F` वैश्विक खोज ओवरले (`shell.overlay`) खोलता है; `Ctrl+F` इन-सेशन खोज बार खोलता है।
- **HTTP रूट**: `POST /dsh-locator/v1/find`, `POST /dsh-locator/v1/read`, और `POST /dsh-locator/v1/status` (केवल फ़ाइलें; पुराने `/content*` रूट `0.25.0` में हटाए जाने के लिए अप्रचलित हैं)।

### CLI और MCP बाइनरी

- `dsh-locator`: कमांड-लाइन खोज और स्थिति उपयोगिता।
- `dsh-locator-mcp`: MCP `2025-11-25` (`--api=2026-11`) बोलने वाला स्थानीय MCP सर्वर; `examples/mcp/claude.json` और [docs/cli-mcp.md](docs/cli-mcp.md) देखें।

## कॉन्फ़िगरेशन

DSH `cordis.patch.yml` या प्लगइन सेटिंग्स UI में सामान्य विकल्प कॉन्फ़िगर करें ([docs/config.md](docs/config.md) में पूर्ण संदर्भ):

| कुंजी | डिफ़ॉल्ट | विवरण |
|---|---|---|
| `roots` | उपयोगकर्ता होम निर्देशिका (`$HOME`) | इंडेक्स करने के लिए रूट निर्देशिकाएं |
| `contentIndex` | `true` | स्थानीय पूर्ण-टेक्स्ट बॉडी इंडेक्सिंग सक्षम करें |
| `contentLazy` | `true` | प्रारंभिक स्टार्टअप को तेज़ रखने के लिए बॉडी इंडेक्स को लेज़ी रूप से बनाएं |
| `contentMaxTotalBytes` | `1600000000` | बॉडी इंडेक्स के लिए कुल बाइट सीमा (~1.6 GB) |
| `contentMaxFiles` | `200000` | बॉडी इंडेक्स में फ़ाइलों की अधिकतम संख्या |
| `contentMaxSessions` | `1000` | इंडेक्स किए गए DSH सत्रों की अधिकतम संख्या |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | त्रि-स्तरीय बहिष्करण नियम; `notReadable` `scope-denied` लौटाते हुए सख्त पठन बाड़ लागू करता है |
| `stateDir` | प्लेटफ़ॉर्म कैश निर्देशिका | सूचकांक और स्थिति संग्रहण (Windows पर `%LOCALAPPDATA%\dsh-locator`, macOS पर `~/Library/Application Support/dsh-locator`, Linux पर `~/.cache/dsh-locator`) |
| `resourcePreset` | `'balanced'` | संसाधन उपयोग प्रीसेट |
| `windowsUsn` | `false` | Windows पर NTFS USN जर्नल त्वरण सक्षम करें |
| `enableAdminTools` | `false` | एजेंटों के लिए एडमिन और प्रीफ़्लाइट टूल उजागर करें |
| `legacyTools` | `false` | पुराने संगतता टूल नाम पंजीकृत करें |

## सुरक्षा सीमाएं, अनुमतियां और ज्ञात सीमाएं

- **स्थानीय ऑफ़लाइन सूचकांक**: शून्य टेलीमेट्री और शून्य फ़ाइल अपलोड; POSIX सिस्टम पर `stateDir` और स्टेट फ़ाइलें डिफ़ॉल्ट रूप से `0700` / `0600` अनुमतियों पर होती हैं।
- **पथ और सिमलिंक सुदृढ़ीकरण**: ओपन और रिवील ऑपरेशन `realpath`, `O_NOFOLLOW`, और इनोड/डिवाइस पहचान सत्यापित करते हैं, जबकि `notReadable` पठन पथों पर सख्त `scope-denied` बाड़ लागू करता है। OS ओपनर को पथ सौंपने में एक संकीर्ण TOCTOU विंडो बनी रहती है।
- **वैकल्पिक URL ताज़गी जांच**: यदि `urlFreshness: true` को मैन्युअल रूप से सक्षम किया जाता है, तो अंतर्निहित SSRF गार्ड निजी, लूपबैक, लिंक-लोकल और मल्टीकास्ट पतों को अवरुद्ध करते हैं, हालांकि सैद्धांतिक DNS रीबाइंडिंग विंडो बनी रहती है; संवेदनशील परिवेश में इसे अक्षम रखें।
- **ज्ञात सीमाएं**: जब तक `ocrCommand` कॉन्फ़िगर न हो, छवियों का OCR नहीं होता; `/mnt/c` के अंतर्गत WSL माउंट Windows-साइड फ़ाइल सूचनाएं छोड़ सकते हैं; Linux वॉचर `inotify` डिस्क्रिप्टर सीमाओं से बंधे हैं; `CGO_ENABLED=0` के साथ macOS डेवलपमेंट बिल्ड `kqueue` (4,096-निर्देशिका सीमा; रिलीज़ बिल्ड macOS पर cgo `FSEvents` संकलित करते हैं) पर वापस जाते हैं।

## संगतता

| आवश्यकता | समर्थित सीमा |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| प्लेटफ़ॉर्म और आर्किटेक्चर | Windows / macOS / Linux (`x64` और `arm64`, बंडल की गई `indexd` बाइनरी) |
| पैकेज प्रबंधक (स्रोत से) | `pnpm@12.16.1` |

अपग्रेड और माइग्रेशन नोट्स [docs/upgrade.md](docs/upgrade.md) में प्रलेखित हैं।

## एक्सटेंशन और उन्नत उपयोग

- **बाहरी MCP एकीकरण**: `dsh-locator-mcp --api=2026-11` के माध्यम से बाहरी MCP क्लाइंट को अपना स्थानीय डिस्क सूचकांक उजागर करें; [docs/cli-mcp.md](docs/cli-mcp.md) देखें।
- **निदान और मूल्यांकन**: परिवेश निदान के लिए `pnpm run doctor` या पुनर्प्राप्ति गुणवत्ता बेंचमार्क के लिए `pnpm run eval:ai` चलाएं।
- **संसाधन ट्यूनिंग**: बहुत बड़े मोनोरेपो या कम-RAM मशीनों के लिए `resourcePreset`, `contentMaxTotalBytes`, और `notIndexed` समायोजित करें; [docs/performance.md](docs/performance.md) देखें।

## सामान्य प्रश्न

**क्या मुझे Everything या `es.exe` इंस्टॉल करने की आवश्यकता है?**
नहीं। `dsh-locator` अपना स्वयं का क्रॉस-प्लेटफ़ॉर्म Go इंजन (`indexd`) बंडल करता है और Windows, macOS, तथा Linux पर तुरंत काम करता है।

**एजेंटों को डिफ़ॉल्ट रूप से केवल 5 टूल क्यों दिखते हैं, और `locator_search` कहाँ है?**
रेज़िडेंट प्रॉम्प्ट बजट को कॉम्पैक्ट रखने और प्रतिक्रिया लिफ़ाफ़े को एकीकृत करने के लिए, डिफ़ॉल्ट रूप से केवल 3 रेज़िडेंट पठन टूल और 2 डेफ़र्ड पठन टूल पंजीकृत होते हैं। यदि कोई मौजूदा वर्कफ़्लो अभी भी पुराने टूल नामों पर निर्भर करता है, तो `legacyTools: true` सेट करें।

**मैं रुकी हुई इंडेक्सिंग या वॉचर सीमाओं का निदान कैसे करूँ?**
`locator_status` का निरीक्षण करें या `pnpm run doctor` चलाएं, फिर Linux `inotify` सीमाओं या WSL क्रॉस-फ़ाइलसिस्टम वॉचर जैसे प्लेटफ़ॉर्म-विशिष्ट मार्गदर्शन के लिए [docs/troubleshooting.md](docs/troubleshooting.md) देखें।

## इकोसिस्टम और अंतरसंचालनीयता

`dsh-locator` [PerryLink DSH प्लगइन परिवार](https://github.com/PerryLink) का हिस्सा है और [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) में सूचीबद्ध है। यह दस्तावेज़ अंतर्ग्रहण, उद्धरण सत्यापन और PKM प्लगइन के साथ स्वाभाविक रूप से जुड़ता है—डाउनस्ट्रीम विश्लेषण से पहले तेज़ स्थानीय खोज और अंश निष्कर्षण संभालते हुए।

## विकास और लाइसेंस

```sh
pnpm install
pnpm run check
```

`pnpm run check` TypeScript टाइपचेकिंग, Vitest परीक्षण, एजेंट स्कीमा सत्यापन, `pack-check`, `verify` (इंजन बाइनरी और गोपनीयता पथ जांच), और एक स्वच्छ `lib` बिल्ड जांच चलाता है।

[Apache-2.0](LICENSE) के तहत लाइसेंस प्राप्त।

<!-- automd:footer -->
Maintained independently by [PerryLink](https://github.com/PerryLink) under the Apache-2.0 license. Not an official DeepSeek product and carries no official endorsement or certification.
<!-- automd:footer -->
