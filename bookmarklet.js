// bookmarklet.js
// 完整版本的书签工具代码
(function() {
    if (window.deepseekExportLoaded) return;
    window.deepseekExportLoaded = true;
    
    // 创建模态框
    const modal = document.createElement('div');
    modal.id = 'deepseek-export-modal';
    modal.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        padding: 24px;
        border-radius: 12px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.2);
        z-index: 10000;
        width: 90%;
        max-width: 500px;
        max-height: 90vh;
        overflow-y: auto;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;
    
    modal.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="margin: 0; color: #333;">💾 DeepSeek对话导出</h2>
            <button id="close-btn" style="background: none; border: none; font-size: 20px; cursor: pointer; color: #666;">×</button>
        </div>
        
        <div style="margin-bottom: 20px;">
            <div style="margin-bottom: 12px;">
                <label style="display: flex; align-items: center; cursor: pointer;">
                    <input type="checkbox" id="export-html" checked style="margin-right: 8px;">
                    <span>包含HTML格式</span>
                </label>
            </div>
            <div style="margin-bottom: 12px;">
                <label style="display: flex; align-items: center; cursor: pointer;">
                    <input type="checkbox" id="export-metadata" checked style="margin-right: 8px;">
                    <span>包含元数据</span>
                </label>
            </div>
            <div style="margin-bottom: 16px;">
                <label style="display: block; margin-bottom: 6px; color: #555;">文件名</label>
                <input type="text" id="export-filename" value="deepseek_chat_${Date.now()}" 
                       style="width: 100%; padding: 8px; border: 1px solid #ddd; border-radius: 4px;">
            </div>
        </div>
        
        <button id="export-btn" style="
            background: #10a37f;
            color: white;
            border: none;
            padding: 12px 20px;
            border-radius: 6px;
            cursor: pointer;
            width: 100%;
            font-size: 16px;
            font-weight: 600;
            transition: background 0.2s;
        ">导出对话为JSON</button>
        
        <div id="status" style="margin-top: 16px; font-size: 14px; min-height: 20px;"></div>
        
        <div style="margin-top: 20px; padding-top: 16px; border-top: 1px solid #eee; font-size: 12px; color: #777;">
            <p>找不到对话？尝试：</p>
            <button id="try-selector-1" style="
                background: #f0f0f0;
                border: none;
                padding: 6px 12px;
                border-radius: 4px;
                cursor: pointer;
                margin-right: 8px;
                font-size: 12px;
            ">方法1查找</button>
            <button id="try-selector-2" style="
                background: #f0f0f0;
                border: none;
                padding: 6px 12px;
                border-radius: 4px;
                cursor: pointer;
                font-size: 12px;
            ">方法2查找</button>
        </div>
    `;
    
    // 创建遮罩层
    const overlay = document.createElement('div');
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.5);
        z-index: 9999;
    `;
    
    document.body.appendChild(overlay);
    document.body.appendChild(modal);
    
    // 查找对话的函数
    function findConversation() {
        console.log('正在查找对话内容...');
        
        // 尝试多种选择器
        const selectors = [
            '[data-message-id]',
            '.message',
            '.chat-message',
            '[class*="message"]',
            '[class*="Message"]',
            '.group > div',
            '.flex-col > div',
            'div[class*="prose"]'
        ];
        
        let allMessages = [];
        
        for (const selector of selectors) {
            try {
                const elements = document.querySelectorAll(selector);
                console.log(`选择器 "${selector}" 找到 ${elements.length} 个元素`);
                
                if (elements.length >= 2) { // 至少有2条消息
                    const messages = [];
                    
                    elements.forEach((el, index) => {
                        const text = el.innerText || el.textContent;
                        if (text && text.trim().length > 3) {
                            // 判断角色
                            let role = 'assistant';
                            const className = el.className || '';
                            const html = el.innerHTML || '';
                            
                            if (className.includes('user') || 
                                className.includes('human') || 
                                text.includes('User:') || 
                                text.includes('You:')) {
                                role = 'user';
                            }
                            
                            messages.push({
                                role: role,
                                content: text.trim(),
                                html: html,
                                index: index
                            });
                        }
                    });
                    
                    if (messages.length > 0) {
                        console.log(`选择器 "${selector}" 成功提取 ${messages.length} 条消息`);
                        allMessages = messages;
                        break;
                    }
                }
            } catch (error) {
                console.error(`选择器 "${selector}" 错误:`, error);
            }
        }
        
        return allMessages;
    }
    
    // 导出函数
    function exportToJson() {
        const statusEl = document.getElementById('status');
        statusEl.innerHTML = '正在查找对话...';
        statusEl.style.color = '#666';
        
        const messages = findConversation();
        
        if (messages.length === 0) {
            statusEl.innerHTML = '<span style="color: #e74c3c;">未找到对话内容。请确保您在DeepSeek聊天页面。</span>';
            return;
        }
        
        statusEl.innerHTML = `找到 ${messages.length} 条消息，正在生成文件...`;
        
        // 获取选项
        const includeHtml = document.getElementById('export-html').checked;
        const includeMetadata = document.getElementById('export-metadata').checked;
        const filename = document.getElementById('export-filename').value || `deepseek_${Date.now()}`;
        
        // 构建对话数据
        const conversation = {
            version: '1.0',
            id: 'conv_' + Date.now(),
            title: document.title.replace(' - DeepSeek', '').replace('DeepSeek', '').trim() || '未命名对话',
            url: window.location.href,
            exportDate: new Date().toISOString(),
            userAgent: navigator.userAgent,
            messages: messages.map(msg => ({
                role: msg.role,
                content: msg.content,
                ...(includeHtml && { html: msg.html }),
                timestamp: new Date(Date.now() - (messages.length - msg.index) * 1000).toISOString()
            })),
            ...(includeMetadata && {
                metadata: {
                    totalMessages: messages.length,
                    userMessages: messages.filter(m => m.role === 'user').length,
                    assistantMessages: messages.filter(m => m.role === 'assistant').length,
                    source: 'DeepSeek Web',
                    exportTool: 'Bookmarklet v1.0'
                }
            })
        };
        
        // 创建并下载JSON文件
        try {
            const jsonString = JSON.stringify(conversation, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename.endsWith('.json') ? filename : filename + '.json';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            statusEl.innerHTML = `<span style="color: #27ae60;">✓ 成功导出 ${messages.length} 条消息</span>`;
        } catch (error) {
            statusEl.innerHTML = `<span style="color: #e74c3c;">导出失败: ${error.message}</span>`;
        }
    }
    
    // 事件监听
    document.getElementById('export-btn').addEventListener('click', exportToJson);
    
    document.getElementById('close-btn').addEventListener('click', function() {
        modal.remove();
        overlay.remove();
        window.deepseekExportLoaded = false;
    });
    
    overlay.addEventListener('click', function() {
        modal.remove();
        overlay.remove();
        window.deepseekExportLoaded = false;
    });
    
    // 添加其他查找方法的按钮
    document.getElementById('try-selector-1').addEventListener('click', function() {
        const statusEl = document.getElementById('status');
        statusEl.innerHTML = '正在使用方法1查找...';
        
        // 尝试其他查找方法
        setTimeout(() => {
            const messages = findConversation();
            if (messages.length > 0) {
                statusEl.innerHTML = `<span style="color: #27ae60;">找到 ${messages.length} 条消息，可以导出了！</span>`;
            } else {
                statusEl.innerHTML = '<span style="color: #e74c3c;">仍然未找到对话内容。</span>';
            }
        }, 500);
    });
    
    document.getElementById('try-selector-2').addEventListener('click', function() {
        const statusEl = document.getElementById('status');
        statusEl.innerHTML = '正在使用方法2查找...';
        
        // 另一种查找方法：查找所有包含文本的div
        setTimeout(() => {
            const allDivs = document.querySelectorAll('div');
            const messages = [];
            
            allDivs.forEach((div, index) => {
                const text = div.innerText || div.textContent;
                if (text && text.trim().length > 20 && text.trim().length < 5000) {
                    messages.push({
                        role: index % 2 === 0 ? 'user' : 'assistant',
                        content: text.trim(),
                        index: index
                    });
                }
            });
            
            if (messages.length > 0) {
                statusEl.innerHTML = `<span style="color: #27ae60;">找到 ${messages.length} 条消息，可以导出了！</span>`;
            } else {
                statusEl.innerHTML = '<span style="color: #e74c3c;">仍然未找到对话内容。</span>';
            }
        }, 500);
    });
    
    console.log('DeepSeek导出工具已加载');
})();
