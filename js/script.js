
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tabName = btn.dataset.tab;
                
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                
                btn.classList.add('active');
                document.getElementById(`${tabName}-tab`).classList.add('active');
            });
        });

        // Password toggle
        document.querySelectorAll('.toggle-password').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.dataset.target;
                const input = document.getElementById(targetId);
                
                if (input.type === 'password') {
                    input.type = 'text';
                    btn.textContent = '🙈';
                } else {
                    input.type = 'password';
                    btn.textContent = '👁️';
                }
            });
        });

        // File input handling
        function setupFileInput(inputId, labelId, infoId) {
            const input = document.getElementById(inputId);
            const label = document.getElementById(labelId);
            const info = document.getElementById(infoId);

            input.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    label.classList.add('has-file');
                    label.innerHTML = `
                        <div>
                            <div style="font-size: 32px; margin-bottom: 8px;">✅</div>
                            <div>File selected</div>
                        </div>
                    `;
                    
                    info.innerHTML = `
                        <div class="file-name">📄 ${file.name}</div>
                        <div class="file-size">Size: ${formatFileSize(file.size)}</div>
                    `;
                    info.classList.add('show');
                }
            });
        }

        setupFileInput('encrypt-file', 'encrypt-file-label', 'encrypt-file-info');
        setupFileInput('decrypt-file', 'decrypt-file-label', 'decrypt-file-info');

        function formatFileSize(bytes) {
            if (bytes === 0) return '0 Bytes';
            const k = 1024;
            const sizes = ['Bytes', 'KB', 'MB', 'GB'];
            const i = Math.floor(Math.log(bytes) / Math.log(k));
            return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
        }

        // Encryption form
        document.getElementById('encrypt-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const file = document.getElementById('encrypt-file').files[0];
            const password = document.getElementById('encrypt-password').value;
            const confirmPassword = document.getElementById('encrypt-confirm-password').value;
            
            const successAlert = document.getElementById('encrypt-success');
            const errorAlert = document.getElementById('encrypt-error');
            const loading = document.getElementById('encrypt-loading');
            const downloadLink = document.getElementById('encrypt-download-link');
            
            successAlert.classList.remove('show');
            errorAlert.classList.remove('show');
            downloadLink.classList.remove('show');
            
            if (password !== confirmPassword) {
                errorAlert.textContent = '❌ Passwords do not match!';
                errorAlert.classList.add('show');
                return;
            }
            
            if (password.length < 8) {
                errorAlert.textContent = '❌ Password must be at least 8 characters long!';
                errorAlert.classList.add('show');
                return;
            }
            
            loading.classList.add('show');
            
            try {
                const encrypted = await encryptFile(file, password);
                const blob = new Blob([encrypted], { type: 'application/octet-stream' });
                const url = URL.createObjectURL(blob);
                const fileName = file.name.split('.')[0] + '_encrypted.bin';
                
                loading.classList.remove('show');
                successAlert.textContent = `✅ File encrypted successfully! Original: ${formatFileSize(file.size)} → Encrypted: ${formatFileSize(encrypted.byteLength)}`;
                successAlert.classList.add('show');
                
                downloadLink.innerHTML = `
                    <a href="${url}" download="${fileName}" class="download-btn">
                        ⬇️ Download Encrypted File
                    </a>
                `;
                downloadLink.classList.add('show');
            } catch (error) {
                loading.classList.remove('show');
                errorAlert.textContent = `❌ Encryption failed: ${error.message}`;
                errorAlert.classList.add('show');
            }
        });

        // Decryption form
        document.getElementById('decrypt-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const file = document.getElementById('decrypt-file').files[0];
            const password = document.getElementById('decrypt-password').value;
            
            const successAlert = document.getElementById('decrypt-success');
            const errorAlert = document.getElementById('decrypt-error');
            const loading = document.getElementById('decrypt-loading');
            const downloadLink = document.getElementById('decrypt-download-link');
            
            successAlert.classList.remove('show');
            errorAlert.classList.remove('show');
            downloadLink.classList.remove('show');
            
            loading.classList.add('show');
            
            try {
                const decrypted = await decryptFile(file, password);
                const blob = new Blob([decrypted], { type: 'audio/mpeg' });
                const url = URL.createObjectURL(blob);
                const fileName = file.name.replace(/\.(encrypted|enc|bin)$/, '_decrypted.mp3');
                
                loading.classList.remove('show');
                successAlert.textContent = `✅ File decrypted successfully! Encrypted: ${formatFileSize(file.size)} → Decrypted: ${formatFileSize(decrypted.byteLength)}`;
                successAlert.classList.add('show');
                
                downloadLink.innerHTML = `
                    <a href="${url}" download="${fileName}" class="download-btn">
                        ⬇️ Download Decrypted File
                    </a>
                    <div style="margin-top: 16px;">
                        <audio controls style="width: 100%; margin-top: 8px;">
                            <source src="${url}" type="audio/mpeg">
                        </audio>
                    </div>
                `;
                downloadLink.classList.add('show');
            } catch (error) {
                loading.classList.remove('show');
                errorAlert.textContent = `❌ Decryption failed: ${error.message}. Please check your password.`;
                errorAlert.classList.add('show');
            }
        });

        // Crypto functions
        async function deriveKey(password, salt) {
            const encoder = new TextEncoder();
            const passwordBuffer = encoder.encode(password);
            
            const keyMaterial = await crypto.subtle.importKey(
                'raw',
                passwordBuffer,
                { name: 'PBKDF2' },
                false,
                ['deriveBits', 'deriveKey']
            );
            
            return await crypto.subtle.deriveKey(
                {
                    name: 'PBKDF2',
                    salt: salt,
                    iterations: 100000,
                    hash: 'SHA-256'
                },
                keyMaterial,
                { name: 'AES-GCM', length: 256 },
                false,
                ['encrypt', 'decrypt']
            );
        }

        async function encryptFile(file, password) {
            const fileBuffer = await file.arrayBuffer();
            const salt = crypto.getRandomValues(new Uint8Array(16));
            const iv = crypto.getRandomValues(new Uint8Array(12));
            
            const key = await deriveKey(password, salt);
            
            const encrypted = await crypto.subtle.encrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                key,
                fileBuffer
            );
            
            const result = new Uint8Array(salt.length + iv.length + encrypted.byteLength);
            result.set(salt, 0);
            result.set(iv, salt.length);
            result.set(new Uint8Array(encrypted), salt.length + iv.length);
            
            return result;
        }

        async function decryptFile(file, password) {
            const fileBuffer = await file.arrayBuffer();
            const data = new Uint8Array(fileBuffer);
            
            const salt = data.slice(0, 16);
            const iv = data.slice(16, 28);
            const encryptedData = data.slice(28);
            
            const key = await deriveKey(password, salt);
            
            const decrypted = await crypto.subtle.decrypt(
                {
                    name: 'AES-GCM',
                    iv: iv
                },
                key,
                encryptedData
            );
            
            return new Uint8Array(decrypted);
        }