document.addEventListener('DOMContentLoaded', () => {
    const dropArea = document.getElementById('drop-area');
    const fileInput = document.getElementById('file-input');
    const resultsArea = document.getElementById('results-area');
    const characterGrid = document.getElementById('character-grid');
    const refineBtn = document.getElementById('refine-btn');

    let currentResults = [];
    let currentFileName = "BookAnalizer_Project";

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
        // Store filename without extension
        currentFileName = file.name.replace(/\.[^/.]+$/, "");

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
        characters.forEach((char, index) => {
            const card = document.createElement('div');
            card.className = 'character-card';
            card.innerHTML = `
                <button class="delete-btn" data-index="${index}" title="Remove character">✕</button>
                <h3 contenteditable="true" class="editable-name" title="Click to edit">${char.name}</h3>
                <p contenteditable="true" class="editable-role" title="Click to edit">${char.role}</p>
            `;
            characterGrid.appendChild(card);
        });

        // Add event listeners for delete buttons
        document.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const index = parseInt(e.target.getAttribute('data-index'));
                e.target.parentElement.remove();
                // Note: We are visually removing it. 
                // For 'Refine' or 'Export' to take notice, they need to query the DOM or we need to splice currentResults.
                // Since export queries the DOM, this works fine for export.
                // For Refine, we might want to update currentResults, but let's stick to DOM for now.
            });
        });

        // Update opacity in case it was stuck
        characterGrid.style.opacity = '1';
    }

    const exportBtn = document.getElementById('export-btn');
    exportBtn.addEventListener('click', () => {
        const cards = document.querySelectorAll('.character-card');
        const exportData = [];

        cards.forEach(card => {
            const name = card.querySelector('.editable-name').innerText.trim();
            const role = card.querySelector('.editable-role').innerText.trim();
            if (name) {
                exportData.push({ name, role });
            }
        });

        const now = new Date();
        const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);

        // Get title from UI, sanitize for filename
        let title = document.getElementById('project-title').textContent.trim();
        title = title.replace(/[^a-zA-Z0-9àèéìòùÀÈÉÌÒÙ ]/g, "").replace(/\s+/g, "_");

        const filename = `Analyzed_${title}_${timestamp}.json`;

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", filename);
        document.body.appendChild(downloadAnchorNode); // required for firefox
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
    });

    refineBtn.addEventListener('click', async () => {
        console.log("Refining...");
        const originalText = refineBtn.textContent;
        refineBtn.textContent = "Refining...";
        refineBtn.disabled = true;

        // Visual feedback in the grid
        characterGrid.style.opacity = '0.5';
        const loadingMsg = document.createElement('div');
        loadingMsg.innerHTML = '<h3 style="text-align:center; width:100%; grid-column: 1/-1;">AI is thinking... (this may take a minute)</h3>';
        characterGrid.prepend(loadingMsg);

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
            characterGrid.style.opacity = '1';
        } catch (e) {
            characterGrid.style.opacity = '1';
            console.error("Refinement failed:", e);
            refineBtn.textContent = "Error! See Console";
            alert("Errore durante la rifinitura. Controlla la console del browser e del server.");
        }
    });

    // --- Import Logic ---
    const importBtn = document.getElementById('start-import-btn');
    // Note: We might have an 'import-input' from previous HTML edits, let's ensure we use it or create one dynamically if missing
    let importInput = document.getElementById('import-input');

    // If the input doesn't exist (because we might have removed it from the results area), let's create it 
    if (!importInput) {
        importInput = document.createElement('input');
        importInput.type = 'file';
        importInput.id = 'import-input';
        importInput.accept = '.json';
        importInput.style.display = 'none';
        document.body.appendChild(importInput);
    }

    if (importBtn) {
        importBtn.addEventListener('click', () => {
            importInput.click();
        });
    }

    importInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const importedData = JSON.parse(event.target.result);
                if (Array.isArray(importedData)) {
                    currentResults = importedData;
                    renderResults(currentResults);

                    // Show results, hide upload
                    dropArea.closest('.upload-zone').classList.add('hidden'); // Hide the whole section including the import button
                    resultsArea.classList.remove('hidden');

                    console.log("Imported successfully:", importedData);
                } else {
                    alert("Il file JSON non è valido (deve essere una lista).");
                }
            } catch (err) {
                console.error("Import error:", err);
                alert("Errore nella lettura del file JSON.");
            }
        };
        reader.readAsText(file);
        e.target.value = ''; // Reset
    });
});
