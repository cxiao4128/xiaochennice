
// ============================================================================
//                          重要：配置说明
// ============================================================================
// 1. 环境变量名称：XDD
//    格式：备注#手机号#密码#UA（UA可选）
//    示例：
//       张三#13012345678#password123
//       李四#13198765432#mypassword#WineProject/1.5.5 (iPhone; iOS 16.6.1)
//       王五#13987654321#123456

//
// 2. UA说明：
//    - 如果提供UA，则使用用户提供的UA
//    - 如果不提供UA，则随机生成iOS 16-17版本的UA
// ============================================================================

const axios = require('axios');
const crypto = require('crypto');

// ============================================================================
// 任务配置参数（按需修改）
// ============================================================================
const TASK_CONFIG = {
    APP_VERSION: '1.5.5',
    PLATFORM: 'iOS',
    TIMEOUT: 30000,
    COUNTDOWN_REFRESH_INTERVAL: 1000,
    WATCH_DURATION_MODE: 'fixed',
    FIXED_WATCH_SEC: 15,
    PROFIT_WAIT_SEC: 2,
    INTERVAL_SEC: 5,
    ACCOUNT_INTERVAL_SEC: 10,
    DEFAULT_TOTAL_TASK: 4,
    WELFARE_RETRY_COUNT: 3,
    WELFARE_RETRY_DELAY: 3,
    GET_AD_RETRY_COUNT: 3,
};

const API_CONFIG = {
    LOGIN: 'https://gw.jiudageapp.com/api/web/auth/pwdLogin',
    GET_AD: 'https://gw.jiudageapp.com/api/web/member/get/internalAdvertisement',
    MEMBER_CENTER: 'https://gw.jiudageapp.com/api/web/member/getMemberInfo',
    RECEIVE_WELFARE: 'https://gw.jiudageapp.com/api/web/newPeopleUnlock/receiveWelfareNineteen',
};

// ===================== UA生成函数 =====================
function generateRandomIOSUA() {
    // iOS版本列表：从16.0.1到17.6.1
    const iosVersions = [
        '16.0.1', '16.0.2', '16.0.3', '16.1', '16.1.1', '16.1.2',
        '16.2', '16.3', '16.3.1', '16.4', '16.4.1', '16.5', '16.5.1',
        '16.6', '16.6.1', '16.7', '16.7.1', '16.7.2', '16.7.3',
        '17.0', '17.0.1', '17.0.2', '17.0.3', '17.1', '17.1.1',
        '17.1.2', '17.2', '17.2.1', '17.3', '17.3.1', '17.4',
        '17.4.1', '17.5', '17.5.1', '17.6', '17.6.1'
    ];
    
    // 设备型号列表
    const deviceModels = [
        'iPhone14,1',  // iPhone 13 mini
        'iPhone14,2',  // iPhone 13 Pro
        'iPhone14,3',  // iPhone 13 Pro Max
        'iPhone14,4',  // iPhone 13
        'iPhone14,5',  // iPhone 14
        'iPhone14,6',  // iPhone 14 Plus
        'iPhone14,7',  // iPhone 14 Pro
        'iPhone14,8',  // iPhone 14 Pro Max
        'iPhone15,1',  // iPhone 15
        'iPhone15,2',  // iPhone 15 Pro
        'iPhone15,3',  // iPhone 15 Pro Max
        'iPhone15,4',  // iPhone 15 Plus
    ];
    
    // 构建版本号（最后一位随机生成）
    const appVersion = TASK_CONFIG.APP_VERSION;
    const buildDate = '2024' + String(Math.floor(Math.random() * 12) + 1).padStart(2, '0') + 
                      String(Math.floor(Math.random() * 28) + 1).padStart(2, '0');
    const buildNumber = buildDate + String(Math.floor(Math.random() * 10)).padStart(2, '0');
    
    // 随机选择iOS版本和设备
    const iosVersion = iosVersions[Math.floor(Math.random() * iosVersions.length)];
    const deviceModel = deviceModels[Math.floor(Math.random() * deviceModels.length)];
    
    // 生成UA
    const ua = `WineProject/${appVersion} (com.jiudage.app; build:${buildNumber}; iOS ${iosVersion}) Alamofire/5.10.2`;
    
    return {
        ua: ua,
        iosVersion: iosVersion,
        deviceModel: deviceModel
    };
}

// ===================== 工具函数 =====================
function log(msg, type = 'INFO') {
    const icons = { 'SUCCESS': '✅', 'ERROR': '❌', 'WARN': '⚠️', 'INFO': 'ℹ️', 'CHECK': '🔍' };
    console.log(`[${icons[type] || 'ℹ️'} ${new Date().toLocaleString()} | ${type}] ${msg}`);
}

function md5UpperCase(str) {
    return crypto.createHash('md5').update(str).digest('hex').toUpperCase();
}

async function fixedWait(seconds) {
    return new Promise(resolve => setTimeout(resolve, seconds * 1000));
}

async function countdownWithProgress(seconds) {
    log(`开始观看广告：${seconds}秒`);
    let remaining = seconds;
    return new Promise(resolve => {
        const interval = setInterval(() => {
            remaining -= TASK_CONFIG.COUNTDOWN_REFRESH_INTERVAL / 1000;
            const progress = Math.round((seconds - remaining) / seconds * 100);
            process.stdout.write(`\r[⏳ 观看进度] ${Math.ceil(remaining)}秒 | ${progress}%`);
            if (remaining <= 0) {
                clearInterval(interval);
                process.stdout.write('\r[⏳ 观看进度] 0秒 | 100%（观看完成）\n');
                resolve();
            }
        }, TASK_CONFIG.COUNTDOWN_REFRESH_INTERVAL);
    });
}

// 获取有效广告（带重试）
async function getValidAd(headers, retryCount = 0) {
    try {
        const adRes = await axios.post(API_CONFIG.GET_AD, '', { headers, timeout: TASK_CONFIG.TIMEOUT });
        const ad = adRes.data?.result;
        if (ad?.id && ad?.videoUrl && !isNaN(Number(ad.id))) {
            log(`获取有效广告：ID=${ad.id}`, 'CHECK');
            return ad;
        }
        throw new Error(`广告信息无效（ID：${ad?.id}）`);
    } catch (err) {
        if (retryCount < TASK_CONFIG.GET_AD_RETRY_COUNT) {
            const nextRetry = retryCount + 1;
            log(`获取广告失败（${nextRetry}/${TASK_CONFIG.GET_AD_RETRY_COUNT}），${TASK_CONFIG.WELFARE_RETRY_DELAY}秒后重试：${err.message}`, 'WARN');
            await fixedWait(TASK_CONFIG.WELFARE_RETRY_DELAY);
            return getValidAd(headers, nextRetry);
        }
        throw new Error(`重试${TASK_CONFIG.GET_AD_RETRY_COUNT}次仍未获取有效广告：${err.message}`);
    }
}

// 福利接口请求（带重试）
async function requestWelfare(headers, videoId, retryCount = 0) {
    if (!videoId || isNaN(Number(videoId))) {
        throw new Error(`videoId无效：${videoId}`);
    }
    try {
        const res = await axios.post(
            `${API_CONFIG.RECEIVE_WELFARE}?videoId=${Number(videoId)}`,
            '',
            { headers, timeout: TASK_CONFIG.TIMEOUT }
        );
        if (!res.data.success) {
            throw new Error(`业务失败：${res.data.message || '未知错误'}`);
        }
        return res.data.result;
    } catch (err) {
        if (retryCount < TASK_CONFIG.WELFARE_RETRY_COUNT) {
            const nextRetry = retryCount + 1;
            log(`福利接口失败（${nextRetry}/${TASK_CONFIG.WELFARE_RETRY_COUNT}），${TASK_CONFIG.WELFARE_RETRY_DELAY}秒后重试：${err.message}`, 'WARN');
            await fixedWait(TASK_CONFIG.WELFARE_RETRY_DELAY);
            return requestWelfare(headers, videoId, nextRetry);
        }
        throw new Error(`重试${TASK_CONFIG.WELFARE_RETRY_COUNT}次后仍失败：${err.message}`);
    }
}

// ===================== 登录相关函数 =====================
async function loginWithPhonePassword(phone, password, customUA = '') {
    log(`正在登录账号：${phone}`, 'INFO');
    
    // 如果用户提供了UA，则使用；否则随机生成
    let loginUA;
    let iosVersion;
    
    if (customUA && customUA.trim()) {
        loginUA = customUA.trim();
        log(`使用用户提供的UA：${loginUA.slice(0, 60)}...`, 'CHECK');
    } else {
        const uaInfo = generateRandomIOSUA();
        loginUA = uaInfo.ua;
        iosVersion = uaInfo.iosVersion;
        log(`随机生成UA：iOS ${iosVersion}, 设备：${uaInfo.deviceModel}`, 'CHECK');
    }
    
    const headers = {
        'Host': 'gw.jiudageapp.com',
        'Content-Type': 'application/json',
        'Connection': 'keep-alive',
        'platform': 'iOS',
        'Accept': '*/*',
        'version': TASK_CONFIG.APP_VERSION,
        'User-Agent': loginUA,
        'Accept-Language': 'zh-Hans-CN;q=1.0',
        'Accept-Encoding': 'br;q=1.0, gzip;q=0.9, deflate;q=0.8',
        'Content-Length': '69'
    };

    const passwordMD5 = md5UpperCase(password);
    
    const requestData = {
        phone: phone,
        password: passwordMD5
    };

    try {
        const response = await axios.post(API_CONFIG.LOGIN, requestData, {
            headers: headers,
            timeout: TASK_CONFIG.TIMEOUT
        });

        if (!response.data.success) {
            throw new Error(`登录失败：${response.data.message || '未知错误'}`);
        }

        const token = response.data.result?.token;
        if (!token) {
            throw new Error('登录成功但未获取到token');
        }

        log(`登录成功！获取到token：${token.slice(0, 20)}...`, 'SUCCESS');
        
        // 返回任务执行所需的headers和UA信息
        return {
            headers: {
                'Authorization': token,
                'User-Agent': 'okhttp/4.10.0', // 任务执行时使用固定UA
                'version': TASK_CONFIG.APP_VERSION,
                'platform': TASK_CONFIG.PLATFORM,
                'Content-Length': '0',
                'Host': 'gw.jiudageapp.com',
                'Connection': 'Keep-Alive',
                'Accept-Encoding': 'gzip'
            },
            token: token,
            iosVersion: iosVersion
        };
    } catch (err) {
        if (err.response) {
            throw new Error(`登录请求失败：${err.response.data?.message || err.message}`);
        }
        throw new Error(`登录异常：${err.message}`);
    }
}

// ===================== 核心业务函数 =====================
async function getMemberInfo(headers) {
    try {
        const res = await axios.post(API_CONFIG.MEMBER_CENTER, '', { headers, timeout: TASK_CONFIG.TIMEOUT });
        if (!res.data.success) throw new Error(res.data.message || '会员信息查询失败');
        const data = res.data.result;
        log(`会员信息：ID=${data.id} | 手机号=${data.phone}`, 'CHECK');
        return data;
    } catch (err) {
        log(`会员信息查询异常：${err.message}`, 'ERROR');
        throw err;
    }
}

// 核心：计算执行次数
async function getTaskExecutionConfig(headers) {
    log('开始查询福利接口配置...', 'CHECK');
    const tempAd = await getValidAd(headers);
    const executeCount = TASK_CONFIG.DEFAULT_TOTAL_TASK;
    log(`设置执行次数：${executeCount}个（直接使用DEFAULT_TOTAL_TASK配置）`, 'SUCCESS');
    
    return {
        executeCount: executeCount,
        tempAdId: tempAd.id,
        finalContribution: 0,
        isTotalZero: false
    };
}

async function runSingleAccount(index, phone, password, customUA = '', remark = `账号${index + 1}`) {
    try {
        log(`\n=====================================`, 'INFO');
        log(`开始执行账号：${remark} (${phone})`, 'SUCCESS');
        log(`=====================================`, 'INFO');
        
        // 1. 登录获取token
        const loginResult = await loginWithPhonePassword(phone, password, customUA);
        const headers = loginResult.headers;
        const iosVersion = loginResult.iosVersion;
        
        log(`📱 设备信息：${TASK_CONFIG.PLATFORM}${iosVersion ? ` ${iosVersion}` : ''} | APP版本：${TASK_CONFIG.APP_VERSION}`, 'INFO');
        log(`🔑 授权令牌：${headers.Authorization.slice(0, 20)}...`, 'INFO');
        
        // 2. 查询会员信息
        await getMemberInfo(headers);
        
        // 3. 关键：获取任务执行配置
        const taskConfig = await getTaskExecutionConfig(headers);
        const { executeCount, tempAdId } = taskConfig;
        
        // 场景2：无需要执行的广告
        if (executeCount <= 0) {
            log(`ℹ️ 无需执行广告（执行次数=${executeCount}）`, 'INFO');
            return;
        }
        
        // 场景3：按计算出的次数执行广告
        log(`📋 开始执行${executeCount}个广告任务`, 'INFO');
        
        for (let i = 0; i < executeCount; i++) {
            const taskNum = i + 1;
            log(`\n📌 开始第${taskNum}/${executeCount}个广告任务`, 'INFO');
            
            // 3.1 获取有效广告（跳过临时广告ID）
            log('🔍 正在获取广告...', 'INFO');
            let ad;
            try {
                ad = await getValidAd(headers);
                while (ad.id === tempAdId) {
                    log(`⚠️ 跳过临时查询广告（ID：${tempAdId}），重新获取...`, 'WARN');
                    ad = await getValidAd(headers);
                }
                log(`✅ 成功获取广告：ID=${ad.id}`, 'SUCCESS');
            } catch (err) {
                log(`❌ 获取广告失败，跳过该任务：${err.message}`, 'ERROR');
                continue;
            }
            
            // 3.2 计算观看时长
            let watchSec = TASK_CONFIG.FIXED_WATCH_SEC;
            if (TASK_CONFIG.WATCH_DURATION_MODE === 'auto') {
                try {
                    const headRes = await axios.head(ad.videoUrl, { timeout: 10000 });
                    const fileSize = parseInt(headRes.headers['content-length'] || 0);
                    watchSec = Math.max(10, Math.ceil(fileSize / 1024 / 1024 * 8));
                    log(`⏱️ auto模式估算时长：${watchSec}秒（${(fileSize / 1024 / 1024).toFixed(2)}MB）`, 'INFO');
                } catch (err) {
                    watchSec = 15;
                    log(`⚠️ auto估算失败，用默认${watchSec}秒`, 'WARN');
                }
            } else {
                log(`⏱️ fixed模式：固定观看${watchSec}秒`, 'INFO');
            }
            
            // 3.3 模拟观看
            await countdownWithProgress(watchSec);
            
            // 3.4 领取福利
            log('🎁 正在领取福利...', 'INFO');
            try {
                const welfareResult = await requestWelfare(headers, ad.id);
                log(`✅ 福利领取成功！`, 'SUCCESS');
                log(`📈 实际贡献值：+${welfareResult.actualReceiveContribution || 0}`, 'SUCCESS');
            } catch (err) {
                log(`❌ 福利领取失败（不影响后续）：${err.message}`, 'ERROR');
            }
            
            // 3.5 间隔等待
            await fixedWait(TASK_CONFIG.PROFIT_WAIT_SEC);
            if (i < executeCount - 1) {
                log(`⏳ 任务间隔等待${TASK_CONFIG.INTERVAL_SEC}秒...`, 'INFO');
                await fixedWait(TASK_CONFIG.INTERVAL_SEC);
            }
        }
        
        log(`\n🎉 ${remark} (${phone}) 任务全部执行完毕！`, 'SUCCESS');
        log(`📊 完成${executeCount}个广告任务（配置：DEFAULT_TOTAL_TASK=${TASK_CONFIG.DEFAULT_TOTAL_TASK}）`, 'CHECK');
        
    } catch (err) {
        log(`\n❌ ${remark} (${phone}) 执行异常：${err.message}`, 'ERROR');
    }
}

// ===================== 入口函数 =====================
async function runMultiAccountTask() {
    const xddEnv = process.env.XDD || '';
    if (!xddEnv) {
        log('未检测到环境变量 XDD（格式：备注#手机号#密码#UA，UA可选）', 'ERROR');
        log('示例：\n张三#13012345678#password123\n李四#13198765432#mypassword#WineProject/1.5.5 (iPhone; iOS 16.6.1)\n王五#13987654321#123456', 'INFO');
        process.exit(1);
    }
    
    const accounts = xddEnv.split(/\r?\n/)
        .map(line => line.trim())
        .filter(line => line && line.includes('#'));
    
    if (accounts.length === 0) {
        log('XDD中无有效账号', 'ERROR');
        process.exit(1);
    }
    
    log(`检测到${accounts.length}个有效账号，开始执行`, 'INFO');
    
    for (let i = 0; i < accounts.length; i++) {
        const parts = accounts[i].split('#').map(item => item.trim());
        let remark, phone, password, customUA = '';
        
        // 解析账号信息（支持2-4个部分）
        if (parts.length >= 3) {
            // 格式1：备注#手机号#密码#UA
            if (parts.length >= 4) {
                [remark, phone, password, customUA] = parts;
            }
            // 格式2：手机号#密码#UA
            else if (parts.length === 3 && /^1[3-9]\d{9}$/.test(parts[0])) {
                phone = parts[0];
                password = parts[1];
                customUA = parts[2];
                remark = `账号${i+1}`;
            }
            // 格式3：备注#手机号#密码
            else if (parts.length === 3) {
                [remark, phone, password] = parts;
            }
        } else {
            log(`第${i+1}行账号格式错误：${accounts[i]}，跳过`, 'ERROR');
            log('正确格式应为：备注#手机号#密码#UA 或 备注#手机号#密码 或 手机号#密码#UA', 'INFO');
            continue;
        }
        
        // 验证手机号格式
        if (!/^1[3-9]\d{9}$/.test(phone)) {
            log(`第${i+1}行手机号格式错误：${phone}，跳过`, 'ERROR');
            continue;
        }
        
        // 验证密码非空
        if (!password) {
            log(`第${i+1}行密码为空，跳过`, 'ERROR');
            continue;
        }
        
        await runSingleAccount(i, phone, password, customUA, remark);
        
        if (i < accounts.length - 1) {
            log(`\n账号切换等待${TASK_CONFIG.ACCOUNT_INTERVAL_SEC}秒...`);
            await fixedWait(TASK_CONFIG.ACCOUNT_INTERVAL_SEC);
        }
    }
    
    log('\n=====================================', 'SUCCESS');
    log(`所有${accounts.length}个账号任务执行完毕！`, 'SUCCESS');
    log('=====================================', 'SUCCESS');
}

// 启动任务
runMultiAccountTask();
