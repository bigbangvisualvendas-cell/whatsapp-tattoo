require('dotenv').config();
const express = require('express');
const axios = require('axios');

const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'tattoo123';
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || '';
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || '';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || '';

// Verificação do webhook
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('Webhook verificado!');
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

// Recebe mensagens
app.post('/webhook', (req, res) => {
  res.sendStatus(200);

  try {
    const body = req.body;
    console.log('Webhook recebido');

    if (body.object === 'whatsapp_business_account') {
      body.entry?.forEach(entry => {
        entry.changes?.forEach(change => {
          if (change.field === 'messages') {
            const messages = change.value.messages;
            if (messages && messages.length > 0) {
              const message = messages[0];
              const from = message.from;
              const msgBody = message.text?.body || '';
              console.log(`Mensagem de ${from}: ${msgBody}`);
              handleIncomingMessage(from, msgBody);
            }
          }
        });
      });
    }
  } catch (err) {
    console.error('Erro:', err);
  }
});

async function handleIncomingMessage(to, text) {
  if (!text) return;

  let reply = 'Olá! Recebi sua mensagem. Em breve um atendente responde.';

  if (OPENAI_API_KEY) {
    try {
      const response = await axios.post(
        'https://api.openai.com/v1/chat/completions',
        {
          model: 'gpt-4o-mini',
          messages: [
            {
              role: 'system',
              content: 'Você é o atendente de um estúdio de tatuagem. Seja educado, objetivo e profissional. Responda em português brasileiro.'
            },
            { role: 'user', content: text }
          ],
          max_tokens: 300
        },
        {
          headers: {
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
            'Content-Type': 'application/json'
          }
        }
      );
      reply = response.data.choices[0].message.content.trim();
    } catch (err) {
      console.error('Erro OpenAI:', err.message);
    }
  }

  await sendWhatsAppMessage(to, reply);
}

async function sendWhatsAppMessage(to, text) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.log('Sem token. Resposta:', text);
    return;
  }

  try {
    await axios.post(
      `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: to,
        type: 'text',
        text: { body: text }
      },
      {
        headers: {
          'Authorization': `Bearer ${WHATSAPP_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
    console.log('Mensagem enviada para', to);
  } catch (err) {
    console.error('Erro ao enviar:', err.response?.data || err.message);
  }
}

app.get('/', (req, res) => {
  res.send('Webhook WhatsApp Tattoo está no ar');
});

app.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});
