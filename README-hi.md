# dsh-locator

[简体中文](README.md) | [English](README-en.md) | [繁體中文](README-zh-TW.md) | [日本語](README-ja.md) | [한국어](README-ko.md) | हिन्दी | [Español](README-es.md) | [Português](README-pt.md) | [Français](README-fr.md) | [Deutsch](README-de.md) | [Русский](README-ru.md)

DeepSeek Harness `>=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC डिफ़ॉल्ट मोड संगत) · Node `^24.22.3 || >=26.13.1` · क्रॉस-प्लेटफ़ॉर्म लोकल डिस्क इंडेक्स (Windows / macOS / Linux)

## परिचय

`dsh-locator` DeepSeek Harness के लिए क्रॉस-प्लेटफ़ॉर्म, मिलीसेकंड फुल-डिस्क फ़ाइल और सेशन सर्च इंजन प्लगइन है। इसमें स्वयं का लोकल Go इंडेक्सिंग डेमन (`indexd`) शामिल है, इसलिए Everything या `es.exe` के बिना Windows, macOS और Linux पर फ़ाइल नाम खोज, फुल-टेक्स्ट कंटेंट खोज, DSH सेशन इतिहास खोज, एजेंट टूल और Web सर्च पैनल (`Ctrl+Shift+F`) चलता है।

- **नाम याद है, फ़ोल्डर नहीं**: स्थायी लोकल इंडेक्स से तुरंत सटीक फ़ाइल खोजें।
- **वाक्य याद है, स्रोत नहीं**: फ़ाइल कंटेंट FTS और DSH सेशन लॉग एक ही टूल और उत्तर प्रारूप साझा करते हैं।
- **पूरी तरह ऑफ़लाइन**: 6 प्लेटफ़ॉर्म के `indexd` बाइनरी शामिल हैं और सारा इंडेक्स लोकल कैश में रहता है।

![dsh-locator सर्च प्रवाह](docs/assets/dsh-locator-flow-v5-light.svg)

## त्वरित शुरुआत

DSH CLI से अपने Web प्रोफ़ाइल में इंस्टॉल करें:

```sh
dsh plugin --profile web add dsh-locator
```

या ऑफ़लाइन `.tgz` पैकेज से इंस्टॉल करें:

```sh
dsh plugin --profile web add ./dsh-locator.tgz
```

DSH Web शुरू करने के बाद `Ctrl+Shift+F` दबाएँ या चैट में `locator_find` चलाकर जांचें। विस्तृत विवरण [docs/install.md](docs/install.md) में है।

## मुख्य क्षमताएँ

| क्षमता | विवरण | प्रवेश |
| --- | --- | --- |
| फ़ाइल नाम व पथ खोज | Everything-शैली क्वेरी सिंटैक्स (एक्सटेंशन, पथ, रेगेक्स, आकार, समय) | `locator_find` या Web पैनल |
| फुल-टेक्स्ट कंटेंट खोज | कोड, Markdown, PDF, DOCX के लिए लोकल FTS (डिफ़ॉल्ट लेज़ी इंडेक्स) | `locator_find` (`mode: 'body'`) |
| DSH सेशन खोज | `sessionId` / `messageId` / `eventRef` सहित लोकल सेशन इतिहास खोज | `locator_find`, `locator_read` |
| सटीक स्निपेट व उद्धरण | पंक्ति सीमा पढ़ना और स्थिर संदर्भ हैंडल बनाना | `locator_read`, `locator_resolve`, `locator_cite` |
| Web ओवरले व पेज खोज | ग्लोबल `Ctrl+Shift+F` और सेशन में `Ctrl+F` | DSH Web `shell.overlay` |
| स्टैंडअलोन CLI व MCP | टर्मिनल या बाहरी MCP क्लाइंट से वही लोकल इंडेक्स उपयोग करें | `dsh-locator`, `dsh-locator-mcp` |

## यह कैसे काम करता है

`dsh-locator` TypeScript/Node प्लगइन शेल और प्री-कंपाइल्ड Go इंजन `indexd` (`linux/win32/darwin` × `x64/arm64`) को जोड़ता है। यह `roots` के लिए स्थायी फ़ाइल नाम इंडेक्स और लेज़ी कंटेंट इंडेक्स बनाता है और OS नेटिव वॉचर (`inotify`, `FSEvents`, Windows वॉचर व वैकल्पिक `USN`) से अपडेट रखता है।

![dsh-locator आर्किटेक्चर](docs/assets/architecture.svg)

सभी टूल और HTTP रूट `apiVersion 2026-11` प्रारूप का उपयोग करते हैं। बेंचमार्क के लिए [docs/performance.md](docs/performance.md) देखें।

## कमांड, टूल और UI

- **स्थायी रीड-ओनली टूल**: `locator_find`, `locator_read`, `locator_status`।
- **डिफ़र्ड रीड-ओनली टूल**: `locator_resolve`, `locator_cite`।
- **वैकल्पिक एडमिन व लेगेसी टूल**: `enableAdminTools: true` और `legacyTools: true` से सक्षम करें ([docs/agent.md](docs/agent.md))।
- **Web शॉर्टकट व रूट**: `Ctrl+Shift+F`, `Ctrl+F`; `POST /dsh-locator/v1/find`, `/read`, `/status`।
- **CLI व MCP**: `dsh-locator`, `dsh-locator-mcp --api=2026-11` ([docs/cli-mcp.md](docs/cli-mcp.md))।

## कॉन्फ़िगरेशन

मुख्य सेटिंग्स (पूर्ण सूची [docs/config.md](docs/config.md) में):

| कुंजी | डिफ़ॉल्ट | विवरण |
| --- | --- | --- |
| `roots` | `$HOME` | इंडेक्स करने के लिए रूट निर्देशिकाएँ |
| `contentIndex` | `true` | लोकल फुल-टेक्स्ट इंडेक्स सक्षम करें |
| `contentLazy` | `true` | आवश्यकतानुसार लेज़ी कंटेंट इंडेक्स बनाएँ |
| `contentMaxTotalBytes` | `1600000000` | कंटेंट इंडेक्स की कुल बाइट सीमा (~1.6 GB) |
| `contentMaxFiles` | `200000` | कंटेंट इंडेक्स की अधिकतम फ़ाइल संख्या |
| `contentMaxSessions` | `1000` | इंडेक्स किए जाने वाले DSH सेशन की सीमा |
| `notIndexed` / `notSearchable` / `notReadable` | `[]` | तीन-स्तरीय अलगाव; `notReadable` पर `scope-denied` |
| `stateDir` | प्लेटफ़ॉर्म कैश | इंडेक्स व स्टेट संग्रहण निर्देशिका |
| `resourcePreset` | `'balanced'` | संसाधन उपयोग प्रीसेट |
| `windowsUsn` | `false` | Windows पर NTFS USN त्वरण सक्षम करें |
| `enableAdminTools` | `false` | एडमिन व डायग्नोस्टिक टूल पंजीकृत करें |
| `legacyTools` | `false` | पुराने संगत टूल नाम पंजीकृत करें |

## सुरक्षा सीमाएँ, अनुमतियाँ और ज्ञात सीमाएँ

- **लोकल ऑफ़लाइन इंडेक्स**: कोई फ़ाइल अपलोड या टेलीमेट्री नहीं; POSIX पर `stateDir` अनुमतियाँ `0700` / `0600` रहती हैं।
- **पथ व सिमलिंक सुरक्षा**: `realpath`, `O_NOFOLLOW` और inode/device जांच; `notReadable` सदैव `scope-denied` लौटाता है।
- **वैकल्पिक URL फ्रेशनेस**: डिफ़ॉल्ट बंद; सक्षम करने पर SSRF सुरक्षा लागू होती है।
- **ज्ञात सीमाएँ**: छवियों का डिफ़ॉल्ट OCR नहीं होता; WSL `/mnt/c` पर परिवर्तन सूचना छूट सकती है; Linux `inotify` कोटा से सीमित है।

## संगतता

- **DeepSeek Harness**: `>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-rc.1 <0.5.0-0` (`0.4.1-alpha.1` PTC सहित)।
- **Node.js**: `^24.22.3 || >=26.13.1`।
- **OS और आर्किटेक्चर**: Windows / macOS / Linux (`x64`, `arm64`, बंडल `indexd`)।
- अपग्रेड जानकारी [docs/upgrade.md](docs/upgrade.md) में देखें।

## एक्सटेंशन और उन्नत उपयोग

- बाहरी MCP क्लाइंट हेतु `dsh-locator-mcp --api=2026-11` चलाएँ ([docs/cli-mcp.md](docs/cli-mcp.md))।
- पर्यावरण जांच के लिए `pnpm run doctor` और गुणवत्ता मूल्यांकन के लिए `pnpm run eval:ai` चलाएँ।
- बड़े रिपॉजिटरी के लिए `resourcePreset`, `contentMaxTotalBytes` और `notIndexed` ट्यून करें ([docs/performance.md](docs/performance.md))।

## सामान्य प्रश्न (FAQ)

- **क्या Everything या `es.exe` चाहिए?** नहीं, `dsh-locator` में क्रॉस-प्लेटफ़ॉर्म Go इंजन `indexd` शामिल है।
- **डिफ़ॉल्ट रूप से केवल 5 टूल क्यों दिखते हैं?** प्रॉम्प्ट बजट बचाने के लिए; पुराने नामों हेतु `legacyTools: true` सेट करें।
- **इंडेक्स या कोटा समस्या कैसे जांचें?** `locator_status` या `pnpm run doctor` चलाएँ और [docs/troubleshooting.md](docs/troubleshooting.md) देखें।

## इकोसिस्टम और इंटरऑपरेबिलिटी

PerryLink DSH प्लगइन इकोसिस्टम का हिस्सा है और दस्तावेज़ निष्कर्षण, उद्धरण सत्यापन व नॉलेज-बेस प्लगइनों के साथ तेज़ खोज और स्निपेट रीडिंग प्रदान करता है।

## विकास और लाइसेंस

```sh
pnpm install
pnpm run check
```

[Apache-2.0](LICENSE) लाइसेंस। सामुदायिक प्लगइन, DeepSeek से संबद्ध नहीं।
