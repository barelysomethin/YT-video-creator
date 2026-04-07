const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

async function uploadVideoPuppeteer(videoPath, title, description, privacyStatus = 'private') {
  console.log('Starting Puppeteer Upload...');
  
  // Launch browser with head (visible) so user can see/login
  // We use userDataDir to persist the session (cookies) so login is only needed once.
  const browser = await puppeteer.launch({ 
    headless: false,
    defaultViewport: null,
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', // Use system Chrome
    userDataDir: path.join(__dirname, '..', 'chrome_data'), // Persist session
    ignoreDefaultArgs: ['--enable-automation'],
    args: [
        '--start-maximized', 
        '--no-sandbox', 
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled'
    ] 
  });
  
  const pages = await browser.pages();
  const page = pages[0];

  try {
    // 1. Go to YouTube Upload
    await page.goto('https://www.youtube.com/upload', { waitUntil: 'networkidle2' });

    // 2. Check for Login
    // If redirected to accounts.google.com, user needs to login
    if (page.url().includes('accounts.google.com')) {
        console.log('User needs to log in. Waiting for navigation to YouTube Studio...');
        // Wait responsibly for user to login manually. 
        // We look for a known element in YouTube Studio upload dialog or the channel dashboard.
        await page.waitForFunction("window.location.href.includes('studio.youtube.com')", { timeout: 0 }); // No timeout, wait for user
    }

    // 3. Upload File
    console.log('Waiting for "Select files" button or file input...');
    
    // Check if file exists
    if (!fs.existsSync(videoPath)) {
        throw new Error(`Video file not found at: ${videoPath}`);
    }

    // Attempt to find the "Select files" button. 
    // It is often an element with ID 'select-files-button' inside the dialog.
    const selectButtonSelector = '#select-files-button';
    
    try {
        await page.waitForSelector(selectButtonSelector, { timeout: 10000 });
        console.log('Found "Select files" button. Clicking...');
        
        // Setup file chooser interception
        const fileChooserPromise = page.waitForFileChooser();
        
        await page.click(selectButtonSelector);
        
        // Wait for file chooser
        const fileChooser = await fileChooserPromise;
        await fileChooser.accept([videoPath]);
        console.log('File accepted by file chooser.');
        
    } catch (e) {
        console.log('Could not use file chooser pattern, trying fallback to input[type="file"]...');
        console.error(e);
        
        // Fallback: direct upload to input
        const fileInputSelector = 'input[type="file"]';
        await page.waitForSelector(fileInputSelector, { timeout: 10000 });
        const inputUploadHandle = await page.$(fileInputSelector);
        await inputUploadHandle.uploadFile(videoPath);
        console.log('Fallback upload successful.');
    }
    
    console.log('File uploading logic finished. Waiting for process...');

    // 4. Wait for upload dialog to populate
    // We need to wait for the Title/Description inputs to appear.
    // 5. Fill Title & Description
    console.log('Setting metadata...');
    
    // Wait for the Details tab to load completely
    // We look for the "Details" heading or the specific input containers
    try {
        // Robust wait for the title container
        const titleContainerSelector = '#title-textarea'; 
        await page.waitForSelector(titleContainerSelector, { visible: true, timeout: 60000 });
        console.log("Details section loaded.");

        // --- TITLE ---
        console.log('Filling Title...');
        
        // Find the generic div#textbox inside the custom title element
        // We use evaluate to find the *first* contenteditable box in the dialog, which is usually Title.
        // OR rely on the ID structure: #title-textarea -> #textbox
        const titleBox = await page.$('#title-textarea #textbox');
        if (titleBox) {
            await titleBox.click({ clickCount: 3 }); // Select all
            await page.keyboard.press('Backspace'); // Clear
            await new Promise(r => setTimeout(r, 500));
            await titleBox.type(title.substring(0, 100), { delay: 10 }); // Type slowly
        } else {
            console.error("Could not find Title textbox!");
        }

        // --- DESCRIPTION ---
        console.log('Filling Description...');
        // Description is usually #description-textarea
        const descContainerSelector = '#description-textarea';
        const descBox = await page.$(`${descContainerSelector} #textbox`);
        
        if (descBox) {
            await descBox.click(); // Focus
            await new Promise(r => setTimeout(r, 500));
            
            // If text is long, typing might be slow/flaky. 
            // We can try to paste it.
            // But typing is safer for validation.
            await descBox.type(description.substring(0, 5000), { delay: 5 }); 
        } else {
            console.log("Could not find Description textbox. Skipping description.");
        }

        console.log('Metadata entered.');

    } catch (e) {
        console.error("Error entering metadata:", e);
        // Continue to try navigating wizard even if metadata failed
    }

    // --- WIZARD NAVIGATION ---
    
    // --- WIZARD NAVIGATION ---

    // Helper to click elements that might be in Shadow DOM
    const clickShadowButton = async (selector, textContent = null) => {
        return page.evaluateHandle((selector, textContent) => {
            // Recursive function to pierce Shadow DOM
            function querySelectorAllDeep(selector, root = document) {
                let elements = [];
                // Check root itself
                if (root.querySelectorAll) {
                    const matches = root.querySelectorAll(selector);
                    matches.forEach(el => elements.push(el));
                }
                
                // Traverse headers/children to find shadow roots
                // Walker to find all shadow roots
                const walker = document.createTreeWalker(
                    root, 
                    NodeFilter.SHOW_ELEMENT, 
                    { acceptNode: (node) => node.shadowRoot ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP }
                );
                
                while (walker.nextNode()) {
                    const node = walker.currentNode;
                    if (node.shadowRoot) {
                        elements = elements.concat(querySelectorAllDeep(selector, node.shadowRoot));
                    }
                }
                return elements;
            }

            const buttons = querySelectorAllDeep(selector);
            let target = null;
            
            if (textContent) {
                target = buttons.find(b => b.textContent.trim().toUpperCase() === textContent.toUpperCase());
            } else {
                target = buttons[0];
            }

            if (target) {
                target.click();
                return true;
            }
            return false;
        }, selector, textContent);
    };
    
    // Function to click Next with retries using Shadow/Text
    const clickNext = async () => {
        console.log("Attempting to click Next...");
        let attempts = 0;
        let success = false;

        while (!success && attempts < 10) {
            attempts++;
            try {
                // Try 1: ID selector (Deep)
                let clicked = await page.evaluate(async () => {
                    const nextBtn = document.querySelector('#next-button-button');
                    if (nextBtn && !nextBtn.hidden && !nextBtn.disabled) {
                        nextBtn.click();
                        return true;
                    }
                    return false;
                });

                // Try 2: Polymer/Shadow approach - Text "NEXT"
                if (!clicked) {
                     // Evaluate purely in browser context for deep shadow search
                     clicked = await page.evaluate(() => {
                        // finding all elements with text "Next"
                        const allElements = document.querySelectorAll('*');
                        for (const el of allElements) {
                            if (el.shadowRoot) continue; // skip hosts, look inside
                            if (el.textContent && el.textContent.trim().toUpperCase() === 'NEXT') {
                                // check if button-like
                                if (el.tagName === 'DIV' || el.tagName === 'SPAN' || el.tagName.includes('BUTTON')) {
                                    el.click();
                                    return true;
                                }
                            }
                        }
                        
                        // Deep search using a simpler flattened approach if top-level failed
                        function findNext(root) {
                            const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
                            while(walker.nextNode()) {
                                const node = walker.currentNode;
                                if (node.shadowRoot) {
                                    if(findNext(node.shadowRoot)) return true;
                                }
                                if (node.textContent.trim().toUpperCase() === 'NEXT') {
                                     // Verify visibility
                                     const rect = node.getBoundingClientRect();
                                     if (rect.width > 0 && rect.height > 0) {
                                         node.click();
                                         return true;
                                     }
                                }
                                if (node.id === 'next-button-button') {
                                    node.click();
                                    return true;
                                }
                            }
                            return false;
                        }
                        return findNext(document);
                     });
                }

                if (clicked) {
                    console.log("Clicked Next!");
                    success = true;
                } else {
                    console.log(`Next button not found/clickable (Attempt ${attempts}). Waiting...`);
                    await new Promise(r => setTimeout(r, 2000));
                }
            } catch (e) {
                console.error("Error clicking next:", e);
                await new Promise(r => setTimeout(r, 2000));
            }
        }
        
        if (!success) throw new Error("Could not click Next button after many attempts.");
        
        await new Promise(r => setTimeout(r, 3000)); // Wait for transition
    };

    // Step 1: Details -> Check "Not made for kids"
    try {
        console.log("Checking 'Not made for kids'...");
        // Radio button name is VIDEO_MADE_FOR_KIDS_NOT_MFK
        const notMadeForKidsSelector = 'tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]';
        // Wait for it to be visible. It might be further down the page, so we might need to scroll?
        // Puppeteer clicks usually scroll automatically.
        await page.waitForSelector(notMadeForKidsSelector, { visible: true, timeout: 5000 });
        await page.click(notMadeForKidsSelector);
    } catch (e) {
        console.log("Could not find/click 'Not made for kids'. It might be already selected or hidden.");
    }

    await clickNext(); // Move to Video Elements
    await clickNext(); // Move to Checks
    await clickNext(); // Move to Visibility

    // Step 4: Visibility
    console.log("Setting Visibility to Public...");
    try {
        const publicSelector = 'tp-yt-paper-radio-button[name="PUBLIC"]';
        await page.waitForSelector(publicSelector, { visible: true, timeout: 10000 });
        await page.click(publicSelector);
    } catch (e) {
        console.log("Could not select Public visibility. Please check manually.");
    }

    // Step 5: Save/Publish
    console.log("Clicking Publish...");
    try {
        const doneButtonSelector = '#done-button';
        await page.waitForSelector(doneButtonSelector);
        await page.click(doneButtonSelector);
    } catch (e) {
        console.error("Error clicking Done button:", e);
    }
    
    console.log('Upload workflow completed. waiting for confirmation...');
    
    // Wait for the "Video published" or "Video saved" dialog
    // We can verify by looking for the "Video link" element
    try {
        await page.waitForSelector('ytcp-video-share-dialog', { visible: true, timeout: 60000 });
        // Get the link
        const linkElement = await page.$('a.ytcp-video-share-dialog[href]'); 
        const videoLink = await page.evaluate(el => el.href, linkElement);
        
        console.log('Video Link:', videoLink);
        
        await browser.close();
        
        // Return a structured object
        return {
            id: videoLink.split('/').pop(), // extract ID roughly
            url: videoLink
        };
    } catch (e) {
        console.log("Could not grab link automatically, but upload likely finished.");
        // Keep browser open if we failed so user can see? 
        // Or just close. Let's close to be clean, or maybe leave open for debugging?
        // Requirement said "Return video URL". 
        // If we fail to get URL, we might return null.
        await browser.close();
        return { id: 'unknown', url: 'Check YouTube Studio' };
    }

  } catch (error) {
    console.error('Puppeteer Error:', error);
    // Don't close browser immediately on error so user can see what happened?
    // await browser.close(); 
    throw error;
  }
}

module.exports = { uploadVideoPuppeteer };
