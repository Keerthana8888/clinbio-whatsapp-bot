// ClinBioSciences WhatsApp Admission Bot
// Runs on Meta's WhatsApp Cloud API free tier (first 1,000 conversations/month free)
// Hosting: free on Render.com

const express = require("express");
const axios = require("axios");
const app = express();
app.use(express.json());

// ====== CONFIG — fill these in from Meta developer dashboard ======
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "clinbio_verify_123"; // you choose this, used when connecting webhook
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || "PASTE_YOUR_ACCESS_TOKEN_HERE";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || "PASTE_YOUR_PHONE_NUMBER_ID_HERE";
const SHEET_WEBHOOK_URL = process.env.SHEET_WEBHOOK_URL || "PASTE_YOUR_GOOGLE_APPS_SCRIPT_URL_HERE";
// ====================================================================

const courses = {
  "1": { name: "UAE Medical Coding", duration: "3 months", eligibility: "Life-science / paramedical graduates" },
  "2": { name: "Pharmacovigilance", duration: "2-3 months", eligibility: "Pharmacy / life-science graduates" },
  "3": { name: "Clinical Data Management", duration: "2-3 months", eligibility: "Life-science / pharmacy graduates" },
  "4": { name: "Regulatory Affairs", duration: "2-3 months", eligibility: "Pharmacy / life-science graduates" },
  "5": { name: "Clinical SAS", duration: "2-3 months", eligibility: "Any science/pharmacy/statistics graduate" }
};

// In-memory session store (resets if server restarts — fine for free/testing tier)
// For production, swap this for a free Google Sheet or a database.
const sessions = {};

function newSession() {
  return { stage: "greet", course: null, lead: {} };
}

// ---- Webhook verification (Meta calls this once when you connect the webhook) ----
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook verified");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// ---- Incoming messages ----
app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const change = entry?.changes?.[0];
    const message = change?.value?.messages?.[0];

    if (message) {
      const from = message.from; // sender's WhatsApp number
      const text = (message.text?.body || "").trim();
      await handleMessage(from, text);
    }
    res.sendStatus(200);
  } catch (err) {
    console.error("Webhook error:", err.message);
    res.sendStatus(200); // always 200 so Meta doesn't retry endlessly
  }
});

async function sendMessage(to, body) {
  await axios.post(
    `https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`,
    {
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body }
    },
    { headers: { Authorization: `Bearer ${WHATSAPP_TOKEN}` } }
  );
}

function courseListText() {
  return Object.entries(courses)
    .map(([k, c]) => `${k}. ${c.name}`)
    .join("\n");
}

function matchCourseInput(text) {
  const t = text.trim().toLowerCase();
  if (courses[t]) return courses[t];
  return Object.values(courses).find(c => t.includes(c.name.toLowerCase().split(" ")[0]));
}

async function handleMessage(from, text) {
  if (!sessions[from]) sessions[from] = newSession();
  const s = sessions[from];
  const lower = text.toLowerCase();

  if (lower === "restart" || lower === "hi" || lower === "hello") {
    sessions[from] = newSession();
    await sendMessage(from,
      `Hello! Welcome to ClinBioSciences 👋\nI'm your AI admission assistant.\n\nWhich course are you interested in? Reply with a number:\n${courseListText()}`
    );
    sessions[from].stage = "choose_course";
    return;
  }

  switch (s.stage) {
    case "greet": {
      await sendMessage(from,
        `Hello! Welcome to ClinBioSciences 👋\nI'm your AI admission assistant.\n\nWhich course are you interested in? Reply with a number:\n${courseListText()}`
      );
      s.stage = "choose_course";
      break;
    }
    case "choose_course": {
      const c = matchCourseInput(text);
      if (!c) {
        await sendMessage(from, `Sorry, I didn't get that. Please reply with a number:\n${courseListText()}`);
        return;
      }
      s.course = c.name;
      await sendMessage(from,
        `Great choice! *${c.name}*\nDuration: ${c.duration}\nEligibility: ${c.eligibility}\n\nWhat would you like to do next?\n1. Book an interview\n2. Check eligibility again\n3. Talk to a human`
      );
      s.stage = "course_menu";
      break;
    }
    case "course_menu": {
      if (text.includes("1")) {
        await sendMessage(from, "Great! Let's get you scheduled. What's your full name?");
        s.stage = "collect_name";
      } else if (text.includes("2")) {
        await sendMessage(from, `Eligibility for ${s.course}: ${courses[Object.keys(courses).find(k => courses[k].name === s.course)].eligibility}\n\nReady to book? Reply 1 to book an interview, or 3 to talk to a human.`);
      } else if (text.includes("3")) {
        await sendMessage(from, "No problem — I'll pass you to our HR team. Could I get your full name, phone number, and email so they can reach you?");
        s.stage = "collect_name";
      } else {
        await sendMessage(from, "Please reply with 1, 2, or 3.");
      }
      break;
    }
    case "collect_name": {
      s.lead.name = text;
      await sendMessage(from, `Thanks, ${text}! What's the best phone number to reach you?`);
      s.stage = "collect_phone";
      break;
    }
    case "collect_phone": {
      s.lead.phone = text;
      await sendMessage(from, "Got it. What's your email address?");
      s.stage = "collect_email";
      break;
    }
    case "collect_email": {
      s.lead.email = text;
      await sendMessage(from, "What's your highest qualification?");
      s.stage = "collect_qualification";
      break;
    }
    case "collect_qualification": {
      s.lead.qualification = text;
      await sendMessage(from, "Preferred interview time — morning, afternoon, or evening?");
      s.stage = "collect_time";
      break;
    }
    case "collect_time": {
      s.lead.time = text;
      const summary = `📋 New Lead\nCourse: ${s.course || "General enquiry"}\nName: ${s.lead.name}\nPhone: ${s.lead.phone}\nEmail: ${s.lead.email}\nQualification: ${s.lead.qualification}\nPreferred time: ${s.lead.time}`;
      console.log(summary);
      await saveLeadToSheet({
        name: s.lead.name,
        phone: s.lead.phone,
        email: s.lead.email,
        qualification: s.lead.qualification,
        course: s.course || "General enquiry",
        time: s.lead.time,
        source: "WhatsApp Bot"
      });

      await sendMessage(from,
        `All set, ${s.lead.name}! ✅\nYour interview request for *${s.course || "ClinBioSciences"}* has been recorded for the ${text.toLowerCase()}.\nOur HR executive will contact you shortly.\n\nThank you for choosing ClinBioSciences!\n\n(Type "hi" anytime to start a new enquiry.)`
      );
      s.stage = "done";
      break;
    }
    case "done": {
      await sendMessage(from, `Type "hi" to start a new enquiry, or contact our HR team directly if you have questions.`);
      break;
    }
  }
}

async function saveLeadToSheet(lead) {
  try {
    if (!SHEET_WEBHOOK_URL || SHEET_WEBHOOK_URL.includes("PASTE_YOUR")) {
      console.log("Sheet webhook not configured — skipping CRM save.");
      return;
    }
    await axios.post(SHEET_WEBHOOK_URL, lead);
    console.log("Lead saved to Google Sheet CRM.");
  } catch (err) {
    console.error("Failed to save lead to sheet:", err.message);
  }
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`ClinBioSciences WhatsApp bot running on port ${PORT}`));
