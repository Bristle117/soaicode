import OpenAI from 'openai';
import fetch from 'node-fetch';
import { createReadStream, writeFileSync, unlinkSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/**
 * Download a Telegram voice message and transcribe it via OpenAI Whisper.
 * Returns the transcribed text string, or null if transcription fails.
 */
export async function transcribeVoiceMessage(bot, fileId) {
  let tempPath = null;

  try {
    // 1. Get the file path from Telegram
    const file = await bot.getFile(fileId);
    const fileUrl = `https://api.telegram.org/file/bot${process.env.TELEGRAM_BOT_TOKEN}/${file.file_path}`;

    // 2. Download the OGG audio
    const response = await fetch(fileUrl);
    if (!response.ok) {
      throw new Error(`Failed to download voice file: ${response.statusText}`);
    }
    const buffer = await response.buffer();

    // 3. Write to a temp file
    tempPath = join(tmpdir(), `vesta_voice_${Date.now()}.ogg`);
    writeFileSync(tempPath, buffer);

    // 4. Send to Whisper API
    const transcription = await openai.audio.transcriptions.create({
      file: createReadStream(tempPath),
      model: 'whisper-1',
      language: 'en',
    });

    return transcription.text || null;
  } catch (err) {
    console.error('[Whisper] Transcription error:', err.message);
    return null;
  } finally {
    // 5. Clean up temp file
    if (tempPath) {
      try { unlinkSync(tempPath); } catch {}
    }
  }
}
