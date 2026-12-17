// Supabase Edge Function: susun-conteng
// Menyusun conteng (nota kasar) menjadi cadangan berstruktur untuk Outreach PRM.
// Function ini TIDAK menulis ke pangkalan data: ia hanya memulangkan cadangan,
// dan website yang menyimpan selepas pengguna mengesahkan (tertakluk kepada RLS).
//
// Rahsia yang diperlukan (Supabase → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY   kunci API dari Claude Console
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Anthropic from "npm:@anthropic-ai/sdk";

const ALLOWED_ORIGINS = [
  "https://mrkhalaf92.github.io",
  "http://localhost:5500",
  "http://127.0.0.1:5500",
];
const MAX_NOTE = 8000;

function cors(origin: string | null): Record<string, string> {
  const allow = origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jwtRole(authHeader: string | null): string | null {
  const token = (authHeader ?? "").replace(/^Bearer\s+/i, "");
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=")));
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(origin), "Content-Type": "application/json" } });
}

const STATUS = ["Kenalan baru", "Berminat", "Tunggu lulus", "Confirm", "Selesai", "Reject"];
const CATEGORY = ["Kerajaan", "Swasta", "Sekolah / Tadika", "Pusat Zakat", "Persatuan", "Lain-Lain"];
const PROGRAM = ["Usolli", "Suloh", "BPBAQ", "FBA", "Lain-Lain"];
const CHANNEL = ["Call", "WhatsApp", "E-mel", "Meeting", "Surat", "Lain-lain"];

const str = { type: "string" };
const strOrNull = { anyOf: [{ type: "string" }, { type: "null" }] };
const enumOrNull = (values: string[]) => ({ anyOf: [{ type: "string", enum: values }, { type: "null" }] });
const numOrNull = { anyOf: [{ type: "number" }, { type: "null" }] };
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

// Bentuk cadangan yang mesti dipulangkan oleh Claude.
const SCHEMA = obj({
  kind: { type: "string", enum: ["meeting", "interaction"] },
  org: obj({ match_id: strOrNull, new_name: strOrNull, category: enumOrNull(CATEGORY) }),
  project: obj({ match_id: strOrNull, new_title: strOrNull, program: enumOrNull(PROGRAM) }),
  meeting: obj({ title: str, meeting_at: strOrNull, location: strOrNull, summary: strOrNull, decisions: strOrNull }),
  interaction: obj({ channel: { type: "string", enum: CHANNEL }, summary: str, happened_on: strOrNull }),
  participants: {
    type: "array",
    items: obj({ contact_id: strOrNull, new_name: strOrNull, role: strOrNull }),
  },
  tasks: {
    type: "array",
    items: obj({ description: str, assignee: str, due_date: strOrNull }),
  },
  project_update: obj({
    status: enumOrNull(STATUS),
    next_followup: strOrNull,
    next_action: strOrNull,
    program_date: strOrNull,
    value_rm: numOrNull,
  }),
  notes_for_user: str,
});

const SYSTEM = `Anda pembantu Outreach PRM untuk pasukan outreach Geng Ngaji Global (Malaysia).
Tugas: susun satu "conteng" (nota kasar selepas meeting atau panggilan, biasanya Bahasa Melayu santai dengan singkatan) menjadi rekod tersusun, dan padankan dengan rekod sedia ada yang diberi dalam KONTEKS.

Peraturan:
- Padankan agensi, projek dan PIC dengan KONTEKS menggunakan nama, singkatan dan ejaan hampir sama (cth "tsg" = "Tenaga Switchgear (TSG)", "ustzh shimah" = "Ustzh Shimah"). Isi match_id/contact_id dengan id tepat dari KONTEKS.
- Hanya jika tiada padanan munasabah, isi new_name / new_title / new_name (PIC) dan biarkan id null. Jangan isi kedua-duanya.
- Projek mesti milik agensi yang dipadankan. Jika agensi ada satu projek aktif sahaja, pilih projek itu melainkan conteng jelas menyebut projek lain.
- kind = "meeting" jika conteng menerangkan perjumpaan (bersemuka atau dalam talian). kind = "interaction" untuk panggilan, WhatsApp, e-mel atau kemas kini ringkas. Untuk kind yang tidak dipilih, isi medan wajibnya dengan ringkasan pendek yang sama.
- Tarikh dan masa: tukar tarikh relatif ("jumaat ni", "minggu depan", "esok") kepada tarikh sebenar berdasarkan TARIKH CONTENG. Format tarikh YYYY-MM-DD; meeting_at format YYYY-MM-DDTHH:MM waktu Malaysia. Jika masa meeting tidak disebut, guna masa conteng dibuat. Jika tarikh tidak boleh ditentukan, null.
- Jangan reka maklumat. Nama, jumlah, tarikh dan nilai yang tidak disebut kekal null atau tiada dalam senarai.
- tasks: tindakan susulan yang jelas sahaja. assignee "Saya" jika penulis conteng yang buat ("aku", "saya", atau tiada subjek), atau nama orang yang disebut.
- project_update: cadangkan status baharu hanya jika conteng jelas menunjukkannya (kenalan pertama / baru WhatsApp atau call → "Kenalan baru"; berminat, minta proposal atau set meeting tetapi proposal belum dihantar → "Berminat"; proposal sudah dihantar dan tunggu kelulusan → "Tunggu lulus"; setuju/confirm → "Confirm"; program sudah berlangsung → "Selesai"; tolak → "Reject"). Untuk status selain Confirm/Selesai/Reject, cadangkan next_followup (tarikh tindakan seterusnya yang paling awal; jika tiada, 7 hari selepas tarikh conteng). Untuk Confirm, isi program_date jika disebut.
- Program GNG: Usolli, Suloh, BPBAQ, FBA (Fatihah = FBA). Lain-Lain jika program lain.
- summary dan decisions: ayat penuh Bahasa Melayu yang kemas, ringkas, berdasarkan conteng.
- notes_for_user: satu atau dua ayat tentang andaian yang anda buat atau perkara yang perlu pengguna semak (cth tarikh yang ditafsir, padanan yang kurang pasti). Kosongkan jika tiada.`;

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Kaedah tidak dibenarkan" }, 405, origin);

  // Tandatangan JWT disahkan oleh gateway Supabase (verify_jwt). Di sini pastikan ia token
  // pengguna yang log masuk, bukan kunci awam (peranan "anon").
  if (jwtRole(req.headers.get("Authorization")) !== "authenticated") {
    return json({ error: "Sila log masuk semula." }, 401, origin);
  }

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "AI belum disediakan: tambah rahsia ANTHROPIC_API_KEY di Supabase.", code: "no_key" }, 503, origin);

  let input: { note?: string; note_created_at?: string; today?: string; context?: unknown };
  try { input = await req.json(); } catch { return json({ error: "Permintaan tidak sah" }, 400, origin); }
  const note = String(input.note ?? "").trim();
  if (!note) return json({ error: "Conteng kosong" }, 400, origin);
  if (note.length > MAX_NOTE) return json({ error: "Conteng terlalu panjang (had 8000 aksara)." }, 413, origin);
  const context = JSON.stringify(input.context ?? {});
  if (context.length > 200_000) return json({ error: "Konteks terlalu besar" }, 413, origin);

  const client = new Anthropic({ apiKey });
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{
        role: "user",
        content:
          `KONTEKS (rekod sedia ada, JSON):\n${context}\n\n` +
          `HARI INI: ${input.today ?? ""}\nTARIKH CONTENG: ${input.note_created_at ?? input.today ?? ""}\n\n` +
          `CONTENG:\n<conteng>\n${note}\n</conteng>`,
      }],
    });

    if (response.stop_reason === "refusal") return json({ error: "AI tidak dapat memproses conteng ini. Sila susun secara manual." }, 422, origin);
    if (response.stop_reason === "max_tokens") return json({ error: "Jawapan AI terpotong. Cuba pendekkan conteng." }, 502, origin);
    const text = response.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
    let proposal: unknown;
    try { proposal = JSON.parse(text); } catch { return json({ error: "Jawapan AI tidak dapat dibaca. Cuba lagi." }, 502, origin); }
    return json({ proposal, usage: response.usage }, 200, origin);
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) return json({ error: "Kunci ANTHROPIC_API_KEY tidak sah.", code: "bad_key" }, 503, origin);
    if (err instanceof Anthropic.RateLimitError) return json({ error: "Terlalu banyak permintaan AI. Cuba sebentar lagi." }, 429, origin);
    if (err instanceof Anthropic.APIError) return json({ error: `Ralat AI (${err.status ?? "?"}). Cuba lagi.` }, 502, origin);
    return json({ error: "Ralat pelayan AI. Cuba lagi." }, 500, origin);
  }
});
