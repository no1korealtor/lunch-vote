document.addEventListener('DOMContentLoaded', () => {
    const radioButtons = document.querySelectorAll('input[name="lunch_menu"]');
    const voteButton = document.getElementById('voteButton');
    const votingSection = document.getElementById('votingSection');
    const resultsSection = document.getElementById('resultsSection');
    const resultsContainer = document.getElementById('resultsContainer');
    const resetButton = document.getElementById('resetButton');

    // 1. Google Sheets CSV Export URL (For Reading)
    const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/1336WtzgQMWILR13gYz-NN7qKqPXWrdFV2rZsGjYUijE/export?format=csv';

    // 2. Vercel Serverless Function API Endpoint (Vercel 배포 시 베스트 프랙티스)
    // Vercel 환경에서는 '/api/vote'로 요청을 보냅니다.
    // 만약 로컬 html파일에서 실행 중이라면 에러 방지를 위해 경로를 조건부로 설정합니다.
    const isLocalHtml = window.location.protocol === 'file:' || window.location.port === '5500';
    let API_WRITE_URL = isLocalHtml ? '' : '/api/vote';

    // 로컬 Live Server 환경에서 테스트하시려면 앞서 안내해드린 Apps Script URL(exec)을 추가해주세요.
    if (isLocalHtml) {
        API_WRITE_URL = 'https://script.google.com/macros/s/AKfycby0KVemDn7Ftly284AkDRHE1nV63nR9uKwIdZovf1E2rMyvW9LN1aabW9Y1qMzm-Aqe/exec'; // ❌ 주의: 여기에 에디터 주소(/edit)를 넣으시면 안됩니다! 반드시 배포된 웹 앱 주소(/exec)를 넣어주세요.
    }

    // Enable button when an option is selected
    radioButtons.forEach(radio => {
        radio.addEventListener('change', () => {
            voteButton.disabled = false;
        });
    });

    async function fetchPollData() {
        let pollData = [
            { name: '비빔밥', votes: 0, emoji: '🥣' },
            { name: '돈까스', votes: 0, emoji: '🍛' },
            { name: '국밥', votes: 0, emoji: '🍲' },
            { name: '샐러드', votes: 0, emoji: '🥗' }
        ];

        try {
            const response = await fetch(SHEET_CSV_URL);
            if (!response.ok) throw new Error('Network response was not ok');
            const csvText = await response.text();

            const rows = csvText.split('\n').map(row => row.trim()).filter(row => row);

            for (let i = 1; i < rows.length; i++) {
                const rowStr = rows[i];
                if (rowStr.includes('비빔밥')) pollData[0].votes++;
                if (rowStr.includes('돈까스')) pollData[1].votes++;
                if (rowStr.includes('국밥')) pollData[2].votes++;
                if (rowStr.includes('샐러드')) pollData[3].votes++;
            }
        } catch (error) {
            console.error('Failed to fetch data from Google Sheets:', error);
        }

        return pollData;
    }

    // Handle vote submission
    voteButton.addEventListener('click', async () => {
        const selectedOption = document.querySelector('input[name="lunch_menu"]:checked');
        if (!selectedOption) return;

        const originalText = voteButton.textContent;
        voteButton.textContent = '투표 등록 중...';
        voteButton.disabled = true;

        const selectedMenuName = selectedOption.value;

        // 투표 결과를 서버(또는 Apps Script)로 전송
        if (API_WRITE_URL) {
            try {
                await fetch(API_WRITE_URL, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    // no-cors mode is needed for Google Apps Script to not throw CORS errors in the browser when redirecting
                    mode: 'no-cors',
                    body: JSON.stringify({
                        menu: selectedMenuName,
                        timestamp: new Date().toISOString()
                    })
                });
            } catch (error) {
                console.error('Failed to submit vote:', error);
                alert('투표 등록에 실패했습니다. 다시 시도해주세요.');
            }
        } else {
            console.warn('API_WRITE_URL이 설정되지 않아 로컬에서만 반영됩니다.');
            alert('⚠️ 구글 시트에 쓰기 연동이 비어있습니다!\n\n데이터베이스에 쓰기 작업을 하려면 중간에 연결 다리(구글 Apps Script 웹앱 URL)가 필요합니다. script.js 파일 15번째 줄의 API_WRITE_URL을 채워주세요.');
        }

        // 전송 후 최신 데이터 다시 받아오기
        const pollData = await fetchPollData();

        // 만약 방금 전송한 내역이 시트에 즉시 반영되지 않았다면(지연 등),
        // 로컬 UI상에서 먼저 +1 처리를 하여 부드러운 사용자 경험을 제공 (Optimistic UI Update)
        const votedItem = pollData.find(item => item.name === selectedMenuName);
        if (votedItem) votedItem.votes += 1;

        voteButton.textContent = originalText;
        voteButton.disabled = false;

        showResults(pollData);
    });

    // Handle reset
    resetButton.addEventListener('click', () => {
        radioButtons.forEach(radio => radio.checked = false);
        voteButton.disabled = true;
        resultsSection.classList.add('hidden');
        votingSection.classList.remove('hidden');
    });

    // Handle view results only
    const viewResultsButton = document.getElementById('viewResultsButton');
    viewResultsButton.addEventListener('click', async () => {
        const originalText = viewResultsButton.textContent;
        viewResultsButton.textContent = '데이터 불러오는 중...';
        viewResultsButton.disabled = true;
        voteButton.disabled = true;

        const pollData = await fetchPollData();

        viewResultsButton.textContent = originalText;
        viewResultsButton.disabled = false;

        showResults(pollData);
    });

    function showResults(pollData) {
        votingSection.classList.add('hidden');
        resultsSection.classList.remove('hidden');

        const totalVotes = pollData.reduce((acc, curr) => acc + curr.votes, 0);
        const sortedData = [...pollData].sort((a, b) => b.votes - a.votes);

        resultsContainer.innerHTML = '';
        sortedData.forEach((item, index) => {
            const percentage = totalVotes > 0 ? Math.round((item.votes / totalVotes) * 100) : 0;
            const resultItem = document.createElement('div');
            resultItem.className = 'result-item';

            const isWinner = index === 0 && item.votes > 0;
            const colorName = isWinner ? 'var(--primary-color)' : '#9ca3af';

            resultItem.innerHTML = `
                <div class="result-header" style="color: ${isWinner ? 'var(--text-main)' : 'var(--text-muted)'}">
                    <span>${item.emoji} ${item.name} <span style="font-weight: 400; font-size: 13px; color: #9ca3af">(${item.votes}표)</span></span>
                    <span>${percentage}%</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-fill" style="background: ${colorName}; width: 0%"></div>
                </div>
            `;

            resultsContainer.appendChild(resultItem);

            setTimeout(() => {
                const fill = resultItem.querySelector('.progress-fill');
                fill.style.width = `${percentage}%`;
            }, 50);
        });
    }
});
