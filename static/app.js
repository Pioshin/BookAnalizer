document.addEventListener('DOMContentLoaded', () => {
    const dropArea = document.getElementById('drop-area');
    const fileInput = document.getElementById('file-input');
    const resultsArea = document.getElementById('results-area');
    const characterGrid = document.getElementById('character-grid');
    const refineBtn = document.getElementById('refine-btn');

    let currentResults = [];

    // Drag & Drop handlers
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropArea.addEventListener(eventName, highlight, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, unhighlight, false);
    });

    function highlight(e) {
        dropArea.classList.add('dragover');
    }

    function unhighlight(e) {
        dropArea.classList.remove('dragover');
    }

    dropArea.addEventListener('drop', handleDrop, false);
    dropArea.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => handleFiles(e.target.files));

    function handleDrop(e) {
        let dt = e.dataTransfer;
        let files = dt.files;
        handleFiles(files);
    }

    function handleFiles(files) {
        if (files.length > 0) {
            uploadFile(files[0]);
        }
    }

    async function uploadFile(file) {
        console.log("Uploading", file.name);
        const formData = new FormData();
        formData.append('file', file);

        try {
            // Show loading state (todo)
            dropArea.innerHTML = `<p>Analisi in corso...</p>`;

            const response = await fetch('/analyze', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                const data = await response.json();
                console.log("Analysis result:", data);
                // Mock result for now if backend returns placeholder
                if (data.message && data.message.includes("not implemented")) {
                    currentResults = [
                        { name: "Renzo Tramaglino", role: "Protagonist" },
                        { name: "Lucia Mondella", role: "Protagonist" },
                        { name: "Don Abbondio", role: "Priest" }
                    ];
                } else {
                    currentResults = data.characters || [];
                }

                renderResults(currentResults);
                dropArea.classList.add('hidden');
                resultsArea.classList.remove('hidden');
            } else {
                console.error("Upload failed");
                dropArea.innerHTML = `<p>Errore durante l'analisi.</p>`;
            }
        } catch (error) {
            console.error("Error:", error);
            dropArea.innerHTML = `<p>Errore di connessione.</p>`;
        }
    }

    function renderResults(characters) {
        characterGrid.innerHTML = '';
        characters.forEach(char => {
            const card = document.createElement('div');
            card.className = 'character-card';
            card.innerHTML = `
                <h3>${char.name}</h3>
                <p>${char.role}</p>
            `;
            characterGrid.appendChild(card);
        });
    }

    refineBtn.addEventListener('click', async () => {
        console.log("Refining...");
        const originalText = refineBtn.textContent;
        refineBtn.textContent = "Working... (Check Server Logs)";
        refineBtn.disabled = true;

        try {
            const response = await fetch('/refine', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ characters: currentResults })
            });

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Server error: ${errorText}`);
            }

            const data = await response.json();
            console.log("Refined Data:", data);

            if (data.characters) {
                currentResults = data.characters;
                renderResults(currentResults);
            }

            refineBtn.textContent = originalText;
            refineBtn.disabled = false;
        } catch (e) {
            console.error("Refinement failed:", e);
            refineBtn.textContent = "Error! See Console";
            alert("Errore durante la rifinitura. Controlla la console del browser e del server.");
        }
    });
});
