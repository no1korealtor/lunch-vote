const { google } = require('googleapis');

export default async function handler(req, res) {
  // CORS 처리 (필요시)
  res.setHeader('Access-Control-Allow-Credentials', true);
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    const { menu, timestamp } = req.body;

    // Vercel 환경 변수에서 값 가져오기
    // Vercel 프로젝트 설정(Environment Variables)에서 등록해야 합니다.
    const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
    const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
    const sheetId = '1336WtzgQMWILR13gYz-NN7qKqPXWrdFV2rZsGjYUijE'; // 사용자 제공 시트 ID

    if (!privateKey || !clientEmail) {
      // 로컬 환경이나 환경변수가 세팅되지 않았을 경우 에러 방지용 임시 응답 처리
      console.warn('Google Credentials (Environment Variables) are missing.');
      return res.status(500).json({ 
        success: false, 
        message: 'Vercel 환경 변수에 GOOGLE_PRIVATE_KEY와 GOOGLE_CLIENT_EMAIL을 설정해주세요.' 
      });
    }

    const auth = new google.auth.GoogleAuth({
      credentials: {
        client_email: clientEmail,
        private_key: privateKey,
      },
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });

    const sheets = google.sheets({ version: 'v4', auth });

    // 시트의 첫 번째 탭(기본값: '시트1' 또는 'Sheet1')에 데이터를 추가합니다.
    await sheets.spreadsheets.values.append({
      spreadsheetId: sheetId,
      range: 'A:B', 
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[timestamp, menu]],
      },
    });

    return res.status(200).json({ success: true, message: '투표가 시트에 기록되었습니다.' });
  } catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ success: false, error: error.message });
  }
}
