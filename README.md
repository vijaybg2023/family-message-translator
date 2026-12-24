# Family Message Translator

Family Message Translator helps someone living abroad send a short voice note in English to a parent or relative in India. The relative opens a private link on a phone, hears the message in their own language, and can speak a reply. The sender then reads an English translation, a short summary, and a few questions for the next call.

This project is an entry for the Sarvam AI Year-End Hackathon track "Call Family More".

## Who it helps

- The sender is most comfortable speaking English and wants the message to sound natural, not like a formal notice.
- The relative is most comfortable in an Indian language and should not need an account, a password, or technical steps. Their screen has one large play button and one large reply button, labelled in their language.

## What it does

1. The sender records up to 30 seconds of English in the browser and picks the relative's language. Malayalam is the default.
2. The app transcribes the recording, translates it, and prepares spoken audio. The sender can read the text and play the translation before sharing.
3. The sender gets a hard-to-guess link. The relative opens it with no sign-in.
4. The relative plays the message and records a spoken reply.
5. The sender can play the original reply, read the English translation, read a short summary, and see questions to ask on the next call.
6. The sender can delete the message. Recordings, transcripts, and replies are kept for 7 days and then deleted.

## Languages

The language list is the set that every Sarvam product in this flow can handle:

Malayalam, Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati, Punjabi, and Odia.

Saaras speech to text and Sarvam Translate support more Indian languages. Bulbul text to speech currently speaks these ten Indian languages plus English, and the relative has to hear the message, so the picker stops at that shared set. Odia is sent as `od-IN`. Bulbul Odia speaker IDs use the `or` tag, for example `rashmita_or_companion`.

## How each Sarvam product is used

All Sarvam calls stay on the server. The browser never receives `SARVAM_API_KEY`.

| Product | Model | Role in this app |
| --- | --- | --- |
| Saaras | `saaras:v4` | `POST /speech-to-text` with `mode=transcribe`. English recordings use `en-IN`. Replies use the relative's language code. REST speech to text accepts clips of 30 seconds or less, which is why recording stops at 30 seconds. |
| Mayura | `mayura:v1` | `POST /translate` with `mode=modern-colloquial`, so a family note stays conversational. English to the relative's language on the way out, and the relative's language to `en-IN` on the way back. Mayura accepts up to 1,000 characters per request; longer text is split. |
| Bulbul | `bulbul:v4-flash` | `POST /text-to-speech` turns the translation into speech the relative can play. Each language uses a documented persona built for that language, such as `nimisha_ml_companion` for Malayalam. Output is MP3 so iPhone Safari and Android Chrome can play it. |
| Sarvam 105B | `sarvam-105b` | `POST /v2/chat/completions` writes the reply summary and next-call questions. The prompt allows only facts present in the transcript and translation, and forbids invented family or health details. Reasoning is turned off to keep the free-credit spend small. |

Sarvam Translate (`sarvam-translate:v1`) covers more languages, but it only offers a formal style. Mayura is the better fit for a spoken family message in the languages Bulbul can voice.

Requests authenticate with the `api-subscription-key` header.

## Demo mode and live mode

If `SARVAM_API_KEY` is missing or empty, the app runs in **demo mode**:

- The screens, recording, share link, reply, delete, and 7-day retention still work.
- Transcripts, translations, summaries, and questions are fixed sample text.
- Demo playback uses the phone's own speech voice, or a silent placeholder file. That audio is not Bulbul.
- Every demo screen says that the result is sample output, not Sarvam.

If `SARVAM_API_KEY` is set, the app runs in **live mode** and calls Sarvam. Live screens say that the result came from Sarvam.

Demo mode exists so the flow can be tried before a key is available. It is not a substitute for a live Sarvam result.

## Credit limits

The free Sarvam credit is small, so live mode:

- Caps each recording at 30 seconds.
- Stores the transcript, translation, speech, and reply summary, and does not call Sarvam again for the same message or reply.
- Allows one reply per shared message.
- Limits how many credit-spending uploads one server will accept in a day, and how many one visitor can start in an hour.

## Privacy

- Share links use unguessable tokens.
- The sender's phone keeps a separate secret, so only that sender can read replies or delete the message.
- The relative link can play the translated message and send one reply. It cannot delete the message or open the sender's summary.
- Recordings are kept for 7 days, then deleted. The sender can delete a message immediately.

## Architecture

```text
Browser (sender)                 Server                         Sarvam
----------------                 ------                         ------
Record English  ---------------> Save audio
                                 Saaras saaras:v4  -----------> transcript
                                 Mayura mayura:v1  -----------> translation
                                 Bulbul v4 Flash   -----------> spoken audio
Show text and play  <----------- stored result
Create share link   -----------> unguessable token

Browser (relative, no sign-in)
Play spoken audio   <----------- stored Bulbul audio
Record reply        -----------> Saaras, then Mayura to English
                                 Sarvam 105B summary and questions

Browser (sender)
Play original reply, read translation, summary, and questions
Delete message      -----------> remove audio and records
```

Local data lives in `data/`, which is gitignored. The JSON store and audio files stay on the server running the app.

## Setup from a fresh clone

```bash
git clone <repository-url>
cd <repository-directory>
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

To use live Sarvam calls, put the key in `.env`:

```bash
SARVAM_API_KEY=your_key_here
```

Leave the value empty to stay in demo mode. Restart the dev server after changing `.env`.

`ffprobe` from FFmpeg is used to check recording length. If it is not installed, the app falls back to the duration reported by the browser.

Microphone access needs a secure context: `localhost` or HTTPS. iPhone Safari usually records `audio/mp4`. Android Chrome usually records `audio/webm`. Saaras REST accepts both.

## Tests

```bash
npm test
```

The tests mock Sarvam HTTP responses in the documented shapes for speech to text, translation, text to speech, and chat completions. They also check that demo mode does not call Sarvam and that a finished message is not processed twice.

Production build:

```bash
npm run build
npm start
```

## License

MIT. See [LICENSE](LICENSE).
