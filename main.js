// Supabase credentials
const supabaseUrl = 'https://bznasvgacihtxykwzkxx.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJ6bmFzdmdhY2lodHh5a3d6a3h4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc4NDYyMzcsImV4cCI6MjEwMzQyMjIzN30.s_XCigUxHHG-9fTQQ0Pie6uU583lpcUkS3-ncsUzMw0'; // paste full key here
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// Check which page we are on
const isDashboard = document.title.includes("Dashboard");

if (isDashboard) {
    setupAdminDashboard();
} else {
    setupLandingPage();
}

async function setupAdminDashboard() {
    // 1. Session Check
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        // Redirect to landing page and open login modal (we use a hash for simplicity)
        window.location.href = 'index.html#login';
        return;
    }

    // 2. Setup Logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            await supabase.auth.signOut();
            window.location.href = 'index.html';
        });
    }

    const form = document.getElementById('upload-form');
    if (!form) return;

    const titleInput = document.getElementById('asset-title');
    const typeButtons = document.querySelectorAll('.asset-type-btn');
    const fileInput = document.getElementById('file-upload');
    const descInput = document.getElementById('asset-desc');
    const submitBtn = document.getElementById('submit-btn');
    const tableBody = document.getElementById('assets-table-body');
    const fileNameDisplay = document.getElementById('file-name-display');

    let selectedType = 'Image';

    // Show selected filename and auto-detect type
    fileInput.addEventListener('change', () => {
        const file = fileInput.files[0];
        if (file) {
            fileNameDisplay.textContent = '📎 ' + file.name;
            fileNameDisplay.classList.remove('hidden');
            // Auto-switch type toggle based on file
            if (file.type.startsWith('video/')) {
                typeButtons.forEach(b => {
                    b.classList.remove('bg-primary-container', 'text-on-primary-container');
                    b.classList.add('text-on-surface-variant');
                });
                const videoBtn = document.querySelector('[data-type="Video"]');
                if (videoBtn) {
                    videoBtn.classList.remove('text-on-surface-variant');
                    videoBtn.classList.add('bg-primary-container', 'text-on-primary-container');
                }
                selectedType = 'Video';
            } else {
                typeButtons.forEach(b => {
                    b.classList.remove('bg-primary-container', 'text-on-primary-container');
                    b.classList.add('text-on-surface-variant');
                });
                const imageBtn = document.querySelector('[data-type="Image"]');
                if (imageBtn) {
                    imageBtn.classList.remove('text-on-surface-variant');
                    imageBtn.classList.add('bg-primary-container', 'text-on-primary-container');
                }
                selectedType = 'Image';
            }
        }
    });

    // Handle type selection manually
    typeButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            typeButtons.forEach(b => {
                b.classList.remove('bg-primary-container', 'text-on-primary-container');
                b.classList.add('text-on-surface-variant');
            });
            e.target.classList.remove('text-on-surface-variant');
            e.target.classList.add('bg-primary-container', 'text-on-primary-container');
            selectedType = e.target.dataset.type;
        });
    });

    // Handle File Upload
    submitBtn.addEventListener('click', async () => {
        const title = titleInput.value;
        const desc = descInput.value;
        const file = fileInput.files[0];

        if (!title || !file) {
            alert('Please provide a title and select a file.');
            return;
        }

        try {
            submitBtn.textContent = 'Uploading...';
            submitBtn.disabled = true;

            // 1. Upload to Supabase Storage (bucket named 'portfolio')
            const fileExt = file.name.split('.').pop();
            const fileName = `${Math.random()}.${fileExt}`;
            const filePath = `${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from('portfolio')
                .upload(filePath, file);

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: publicUrlData } = supabase.storage
                .from('portfolio')
                .getPublicUrl(filePath);

            const downloadURL = publicUrlData.publicUrl;

            // 2. Save metadata to Supabase DB (table named 'assets')
            const { error: dbError } = await supabase
                .from('assets')
                .insert([
                    { title: title, type: selectedType, description: desc, url: downloadURL }
                ]);

            if (dbError) throw dbError;

            alert('Upload successful!');
            form.reset();
            fetchAdminAssets(); // Refresh table
        } catch (error) {
            console.error('Error uploading:', error);
            alert('Error uploading asset: ' + error.message);
        } finally {
            submitBtn.textContent = 'Save Asset';
            submitBtn.disabled = false;
        }
    });

    // Attach delete to window so inline onclick works
    window.deleteAsset = async function (id) {
        if (confirm('Are you sure you want to delete this asset?')) {
            const { error } = await supabase.from('assets').delete().eq('id', id);
            if (error) {
                console.error(error);
                alert("Error deleting");
            } else {
                fetchAdminAssets();
            }
        }
    }

    // Fetch initially
    async function fetchAdminAssets() {
        tableBody.innerHTML = ''; // Clear table
        const { data: assets, error } = await supabase
            .from('assets')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error(error);
            return;
        }

        assets.forEach((asset) => {
            const date = new Date(asset.created_at).toLocaleDateString();
            const id = String(asset.id).substring(0, 6);

            let thumbnail = '';
            if (asset.type === 'Image') {
                thumbnail = `<img class="w-full h-full object-cover rounded-[0.25rem]" src="${asset.url}"/>`;
            } else {
                thumbnail = `<span class="material-symbols-outlined text-outline-variant">smart_display</span>`;
            }

            const tr = document.createElement('tr');
            tr.className = 'hover:bg-white/5 transition-colors group';
            tr.innerHTML = `
                <td class="py-4 px-4">
                    <div class="w-16 h-12 bg-surface-container-highest rounded flex justify-center items-center overflow-hidden">
                        ${thumbnail}
                    </div>
                </td>
                <td class="py-4 px-4 text-on-surface">${asset.title} <br/><span class="text-xs text-outline font-mono">ID: ${id}</span></td>
                <td class="py-4 px-4 text-on-surface-variant font-mono">${date}</td>
                <td class="py-4 px-4 text-right">
                    <button aria-label="Delete" class="text-error hover:text-red-400 transition-colors p-2" onclick="deleteAsset('${asset.id}')">
                        <span class="material-symbols-outlined text-xl">delete</span>
                    </button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }

    fetchAdminAssets();
}

async function setupLandingPage() {
    const portfolioGrid = document.getElementById('portfolio-grid');

    // Login Modal Logic
    const loginBtn = document.getElementById('login-btn');
    const loginModal = document.getElementById('login-modal');
    const closeLoginBtn = document.getElementById('close-login-btn');
    const loginForm = document.getElementById('login-form');
    const emailInput = document.getElementById('login-email');
    const passInput = document.getElementById('login-password');
    const loginError = document.getElementById('login-error');

    function openModal() {
        if (loginModal) {
            loginModal.classList.remove('opacity-0', 'pointer-events-none');
            document.getElementById('login-modal-content').classList.remove('scale-95');
        }
    }

    function closeModal() {
        if (loginModal) {
            loginModal.classList.add('opacity-0', 'pointer-events-none');
            document.getElementById('login-modal-content').classList.add('scale-95');
        }
    }

    if (loginBtn) loginBtn.addEventListener('click', openModal);
    if (closeLoginBtn) closeLoginBtn.addEventListener('click', closeModal);

    // If redirected from admin page
    if (window.location.hash === '#login') {
        openModal();
        history.replaceState(null, null, ' '); // remove hash
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginError.classList.add('hidden');
            const submitBtn = document.getElementById('login-submit-btn');
            submitBtn.textContent = 'Authenticating...';

            const { data, error } = await supabase.auth.signInWithPassword({
                email: emailInput.value,
                password: passInput.value,
            });

            if (error) {
                loginError.textContent = error.message;
                loginError.classList.remove('hidden');
                submitBtn.innerHTML = `Authenticate <span class="material-symbols-outlined text-sm">login</span>`;
            } else {
                window.location.href = 'admin.html';
            }
        });
    }

    // Fetch Data
    if (portfolioGrid) {
        const { data: assets, error } = await supabase
            .from('assets')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching assets:', error);
            return;
        }

        portfolioGrid.innerHTML = '';
        assets.forEach((asset) => {
            let mediaHtml = '';
            if (asset.type === 'Image') {
                mediaHtml = `<img class="w-full h-full object-cover rounded-xl" src="${asset.url}" />`;
            } else {
                mediaHtml = `<video class="w-full h-full object-cover rounded-xl" controls src="${asset.url}"></video>`;
            }

            const card = document.createElement('div');
            card.className = 'glass-panel rounded-xl glass-top-edge p-4 group flex flex-col gap-4';
            card.innerHTML = `
                <div class="w-full aspect-[4/3] bg-surface-container rounded-xl overflow-hidden relative">
                    ${mediaHtml}
                </div>
                <div class="px-2">
                    <h3 class="font-headline-md text-headline-md text-on-surface mb-2 group-hover:text-primary transition-colors">${asset.title}</h3>
                    <p class="font-body-md text-body-md text-on-surface-variant line-clamp-2">${asset.description}</p>
                </div>
            `;
            portfolioGrid.appendChild(card);
        });
    }
}
