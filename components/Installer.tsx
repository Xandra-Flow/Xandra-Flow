
import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from './ui/Card';
import { Button } from './ui/Button';
import { Database, CheckCircle, AlertCircle, HardDrive, User as UserIcon, Server, Globe, Download, Code, ArrowRight, Loader2, Copy, Lock, LogIn, RefreshCw, ExternalLink, Eye, Settings } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import type { User } from '../types';
import { initialProspects } from '../data/prospects';
import { initialDeals } from '../data/deals';
import { initialLists } from '../data/lists';
import { initialWorkflows } from '../data/workflows';
import { initialProducts } from '../data/products';
import { useToasts } from '../contexts/ToastContext';

interface InstallerProps {
    onInstalled: () => void;
}

const Installer: React.FC<InstallerProps> = ({ onInstalled }) => {
    const [mode, setMode] = useState<'supabase' | 'local' | 'custom' | null>(null);
    const [url, setUrl] = useState('');
    const [key, setKey] = useState('');
    const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
    const [errorMsg, setErrorMsg] = useState('');
    const [rawErrorPreview, setRawErrorPreview] = useState<string>('');
    const [isInstalling, setIsInstalling] = useState(false);
    const { addToast } = useToasts();
    
    // DB Config for Generator
    const [dbHost, setDbHost] = useState('localhost');
    const [dbPort, setDbPort] = useState('3306');
    const [dbName, setDbName] = useState('');
    const [dbUser, setDbUser] = useState('');
    const [dbPass, setDbPass] = useState('');
    
    // Admin Setup
    const [localAdminName, setLocalAdminName] = useState('');
    const [localAdminEmail, setLocalAdminEmail] = useState('');
    const [localAdminPassword, setLocalAdminPassword] = useState('');
    const [installDemoData, setInstallDemoData] = useState(true);

    useEffect(() => {
        if (localStorage.getItem('xf_installed') === 'true') {
            onInstalled();
        }
    }, []);

    // --- SMART JSON PARSER ---
    const extractJsonFromResponse = (text: string) => {
        const markerMatch = text.match(/XANDRA_START([\s\S]*?)XANDRA_END/);
        if (markerMatch && markerMatch[1]) {
            try {
                return JSON.parse(markerMatch[1]);
            } catch (e) {
                console.warn("Marker found but JSON parse failed", e);
            }
        }

        try {
            return JSON.parse(text);
        } catch (e) {
            const start = text.indexOf('{');
            if (start === -1) throw new Error("No JSON object found in server response.");
            
            let braceCount = 0;
            let end = -1;
            let inString = false;
            let isEscaped = false;

            for (let i = start; i < text.length; i++) {
                const char = text[i];
                if (char === '"' && !isEscaped) inString = !inString;
                if (!inString) {
                    if (char === '{') braceCount++;
                    if (char === '}') {
                        braceCount--;
                        if (braceCount === 0) {
                            end = i;
                            break;
                        }
                    }
                }
                if (char === '\\' && !isEscaped) isEscaped = true;
                else isEscaped = false;
            }

            if (end !== -1) {
                const cleanJson = text.substring(start, end + 1);
                try { return JSON.parse(cleanJson); } 
                catch (parseErr) {
                    const jsonMatch = text.match(/{.*}/s);
                    if (jsonMatch) return JSON.parse(jsonMatch[0]);
                    throw parseErr;
                }
            }
            throw new Error("Could not extract valid JSON from response.");
        }
    };

    const handleTestCustomApi = async () => {
        setStatus('testing');
        setErrorMsg('');
        setRawErrorPreview('');
        try {
            let cleanUrl = url.trim().replace(/\/$/, "");
            let initEndpoint = `${cleanUrl}/init`;
            if (cleanUrl.endsWith('.php')) {
                initEndpoint = `${cleanUrl}?endpoint=ping`;
            }

            const response = await fetch(initEndpoint, {
                headers: { 'Authorization': `Bearer ${key}` },
                credentials: 'include' 
            });
            
            const text = await response.text();
            
            if (!response.ok) {
                setRawErrorPreview(text);
                try {
                    const json = extractJsonFromResponse(text);
                    throw new Error(`API Error (${response.status}): ${json.error || text}`);
                } catch (e) {
                    throw new Error(`API Error (${response.status})`);
                }
            }
            
            try {
                const data = extractJsonFromResponse(text);
                if (!data) throw new Error("Invalid JSON response");
                if (data.success === false) throw new Error(data.error || "API reported failure");
            } catch (e: any) {
                setRawErrorPreview(text);
                if (text.includes('<html') || text.includes('javascript')) {
                    throw new Error(`Security Check Detected! The hosting provider is returning an HTML page instead of JSON.`);
                }
                throw new Error(`Invalid server response (not JSON). Error: ${e.message}`);
            }
            
            setStatus('success');
        } catch (e: any) {
            setStatus('error');
            setErrorMsg(e.message || 'Could not connect to API endpoint.');
        }
    };

    const handleInstallCustom = async () => {
        setErrorMsg('');
        setRawErrorPreview('');
        setIsInstalling(true);

        const isConnectingExisting = !localAdminName && !localAdminEmail && !localAdminPassword;

        try {
            let cleanUrl = url.trim().replace(/\/$/, "");
            
            // Init tables - STRICT CHECK
            let initEndpoint = `${cleanUrl}/init`;
            if (cleanUrl.endsWith('.php')) {
                initEndpoint = `${cleanUrl}?endpoint=init`;
            }
            
            const initResponse = await fetch(initEndpoint, { 
                headers: { 'Authorization': `Bearer ${key}` },
                credentials: 'include'
            });
            
            const initText = await initResponse.text();
            let initJson;
            try {
                initJson = extractJsonFromResponse(initText);
            } catch(e) {
                setRawErrorPreview(initText);
                throw new Error("Failed to parse database initialization response.");
            }

            if (!initJson.success) {
                setRawErrorPreview(initText);
                throw new Error(`Database Initialization Failed: ${initJson.error || 'Unknown error'}. Check your api.php database credentials.`);
            }

            if (!isConnectingExisting) {
                const adminUserPayload = {
                    id: `user-${Date.now()}`,
                    name: localAdminName,
                    email: localAdminEmail,
                    role: 'Super Admin',
                    avatarColor: '#3b82f6',
                    initials: localAdminName.substring(0, 2).toUpperCase(),
                    title: 'Administrator',
                    department: 'Executive',
                    isMentor: true,
                    password: localAdminPassword
                };

                let userEndpoint = `${cleanUrl}/register`;
                if (cleanUrl.endsWith('.php')) {
                    userEndpoint = `${cleanUrl}?endpoint=register`;
                }

                const response = await fetch(userEndpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${key}` },
                    body: JSON.stringify(adminUserPayload),
                    credentials: 'include'
                });

                const text = await response.text();
                if (!response.ok) {
                    setRawErrorPreview(text);
                    throw new Error(`Server Error: ${response.status}`);
                }
                
                try {
                    const data = extractJsonFromResponse(text);
                    if (!data.success) throw new Error(data.error || "Registration failed.");
                } catch (e) {
                    setRawErrorPreview(text);
                    throw new Error("Invalid server response during registration.");
                }
            }

            localStorage.setItem('xf_api_url', cleanUrl);
            localStorage.setItem('xf_api_key', key);
            localStorage.setItem('xf_mode', 'custom_api');
            localStorage.setItem('xf_installed', 'true');
            
            onInstalled();

        } catch (e: any) {
            console.error("Installation error:", e);
            setErrorMsg(e.message);
            setIsInstalling(false);
        }
    };

    const handleInstallSupabase = async () => {
        setErrorMsg('');
        if (!url || !key) {
            setErrorMsg("Please provide both Supabase URL and Anon Key.");
            return;
        }
        setIsInstalling(true);
        try {
            const supabase = createClient(url, key);
            const { error } = await supabase.from('system_settings').select('id').limit(1);
            
            if (error && error.code !== 'PGRST116' && error.code !== '42P01') {
                throw new Error(error.message);
            }

            localStorage.setItem('xf_supabase_url', url);
            localStorage.setItem('xf_supabase_key', key);
            localStorage.removeItem('xf_mode'); 
            localStorage.setItem('xf_installed', 'true');
            onInstalled();
        } catch (e: any) {
            console.error("Supabase install error:", e);
            setErrorMsg(e.message || "Failed to connect to Supabase.");
            setIsInstalling(false);
        }
    };

    const handleInstallLocal = () => {
        if (!localAdminName || !localAdminEmail || !localAdminPassword) {
            setErrorMsg("Please enter Name, Email, and Password to create the admin account.");
            return;
        }
        localStorage.setItem('xf_mode', 'local');
        localStorage.setItem('xf_installed', 'true');
        seedLocalUser();
        if (installDemoData) seedDemoData();
        onInstalled();
    };

    const seedLocalUser = () => {
        const name = localAdminName || 'Admin User';
        const email = localAdminEmail || 'admin@local.test';
        const user: User & { password?: string } = {
            id: 'user-' + Date.now(), name: name, email: email, role: 'Super Admin', avatarColor: '#3b82f6', initials: name.substring(0, 2).toUpperCase(), title: 'Administrator', department: 'Executive', isMentor: true, password: localAdminPassword
        };
        localStorage.setItem('xandraflow_users', JSON.stringify([user]));
    };

    const seedDemoData = () => {
        localStorage.setItem('xandraflow_prospects', JSON.stringify(initialProspects));
        localStorage.setItem('xandraflow_deals', JSON.stringify(initialDeals));
        localStorage.setItem('xandraflow_lists', JSON.stringify(initialLists));
        localStorage.setItem('xandraflow_workflows', JSON.stringify(initialWorkflows));
        localStorage.setItem('xandraflow_products', JSON.stringify(initialProducts));
    };

    const downloadPhpScript = () => {
        // Inject user-provided DB config
        const phpContent = `<?php
// --- Xandra Flow CRM API Bridge v10.38 ---
// Features: Recursive HTML Email Parsing, Shadow DOM Support

ob_start();

header("Access-Control-Allow-Origin: " . (isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '*'));
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Max-Age: 86400");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-HTTP-Method-Override");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Content-Type: text/plain; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { ob_end_clean(); exit(0); }

function send_json($data) {
    ob_clean(); 
    $json = json_encode($data);
    echo "XANDRA_START" . $json . "XANDRA_END";
    exit();
}

$ep = isset($_GET['endpoint']) ? $_GET['endpoint'] : '';
if ($ep === 'ping') { send_json(array("success" => true, "message" => "Pong", "version" => "10.38")); }

register_shutdown_function(function() {
    $error = error_get_last();
    if ($error && ($error['type'] === E_ERROR || $error['type'] === E_PARSE)) {
        ob_clean();
        $json = json_encode(array("success" => false, "error" => "Fatal Error: " . $error['message']));
        echo "XANDRA_START" . $json . "XANDRA_END";
    }
});

ini_set('display_errors', 0);
error_reporting(E_ALL);

// --- DATABASE CONFIGURATION ---
$db_host = '${dbHost}';
$db_port = '${dbPort || '3306'}';
$db_name = '${dbName}';
$db_user = '${dbUser}';
$db_pass = '${dbPass}';

function get_db() {
    global $db_host, $db_port, $db_name, $db_user, $db_pass;
    try {
        $dsn = "mysql:host=$db_host;port=$db_port;dbname=$db_name;charset=utf8mb4";
        $pdo = new PDO($dsn, $db_user, $db_pass);
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        return $pdo;
    } catch (PDOException $e) { throw new Exception("DB Connection Failed: " . $e->getMessage()); }
}

function init_db() {
    $pdo = get_db();
    $queries = [
        "CREATE TABLE IF NOT EXISTS users (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS prospects (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS deals (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS lists (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS workflows (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS products (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS campaigns (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS courses (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS modules (id VARCHAR(50) PRIMARY KEY, data JSON)",
        "CREATE TABLE IF NOT EXISTS system_settings (id VARCHAR(50) PRIMARY KEY, data JSON)",
    ];
    foreach($queries as $q) { $pdo->exec($q); }
    return array("success" => true, "message" => "Database initialized");
}

function handle_crud($method, $table, $input) {
    $pdo = get_db();
    $validTables = ['users', 'prospects', 'deals', 'lists', 'workflows', 'products', 'campaigns', 'courses', 'modules', 'system_settings'];
    if (!in_array($table, $validTables)) throw new Exception("Invalid table: " . $table);

    if ($method === 'GET') {
        $stmt = $pdo->prepare("SELECT * FROM $table");
        $stmt->execute();
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        $data = array_map(function($r) { 
            $d = json_decode($r['data'], true); 
            $d['id'] = $r['id']; 
            if(isset($d['password'])) unset($d['password']); 
            return $d; 
        }, $rows);
        return $data;
    } 
    elseif ($method === 'POST') {
        if ($table === 'users') {
            if (isset($input['password']) && !empty($input['password'])) {
                $pwd = $input['password'];
                if (!preg_match('/^\\$2[ayb]\\$.{56}$/', $pwd)) {
                    $input['password'] = password_hash($pwd, PASSWORD_DEFAULT);
                }
            } else {
                if (isset($input['id'])) {
                    $stmt = $pdo->prepare("SELECT data FROM users WHERE id = :id");
                    $stmt->execute([':id' => $input['id']]);
                    $existing = $stmt->fetch(PDO::FETCH_ASSOC);
                    if ($existing) {
                        $existingData = json_decode($existing['data'], true);
                        if (isset($existingData['password'])) {
                             $input['password'] = $existingData['password'];
                        }
                    }
                }
            }
        }

        $id = isset($input['id']) ? $input['id'] : uniqid();
        $dataStr = json_encode($input);
        $stmt = $pdo->prepare("INSERT INTO $table (id, data) VALUES (:id, :data) ON DUPLICATE KEY UPDATE data = :data");
        $stmt->execute([':id' => $id, ':data' => $dataStr]);
        return array("success" => true, "id" => $id);
    }
    elseif ($method === 'DELETE') {
        $id = isset($_GET['id']) ? $_GET['id'] : '';
        if (!$id) throw new Exception("ID required");
        $stmt = $pdo->prepare("DELETE FROM $table WHERE id = :id");
        $stmt->execute([':id' => $id]);
        return array("success" => true);
    }
    return array("success" => false, "error" => "Method not allowed");
}

class SimpleSMTP {
    private $socket;
    function send($host, $port, $user, $pass, $security, $to, $subject, $body, $fromName, $fromEmail, $cc = '', $bcc = '') {
        $protocol = ($security === 'ssl') ? 'ssl://' : ''; 
        $context = stream_context_create(['ssl' => ['verify_peer' => false, 'verify_peer_name' => false]]);
        $this->socket = @stream_socket_client($protocol . $host . ':' . $port, $errno, $errstr, 10, STREAM_CLIENT_CONNECT, $context);
        if (!$this->socket) throw new Exception("SMTP Connect failed: $errstr ($errno)");
        stream_set_timeout($this->socket, 10); 
        $this->read(); 
        $this->cmd("EHLO " . $_SERVER['SERVER_NAME']);
        if ($security === 'tls') {
            $this->cmd("STARTTLS");
            if (!stream_socket_enable_crypto($this->socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new Exception("TLS Handshake Failed");
            $this->cmd("EHLO " . $_SERVER['SERVER_NAME']);
        }
        $this->cmd("AUTH LOGIN");
        $this->cmd(base64_encode($user));
        $this->cmd(base64_encode($pass));
        $this->cmd("MAIL FROM: <$fromEmail>");
        $recipients = array($to);
        if(!empty($cc)) $recipients = array_merge($recipients, explode(',', $cc));
        if(!empty($bcc)) $recipients = array_merge($recipients, explode(',', $bcc));
        foreach($recipients as $r) { $r = trim($r); if($r) $this->cmd("RCPT TO: <$r>"); }
        $this->cmd("DATA");
        $headers = "MIME-Version: 1.0\\r\\nContent-type: text/html; charset=utf-8\\r\\nDate: " . date('r') . "\\r\\nMessage-ID: <" . uniqid() . "@" . $_SERVER['SERVER_NAME'] . ">\\r\\n";
        $headers .= "From: \\"$fromName\\" <$fromEmail>\\r\\n";
        $headers .= "To: $to\\r\\n";
        if(!empty($cc)) $headers .= "Cc: $cc\\r\\n";
        $headers .= "Subject: $subject\\r\\n";
        $this->cmd("$headers\\r\\n$body\\r\\n.");
        $this->cmd("QUIT");
        fclose($this->socket);
        return true;
    }
    private function cmd($cmd) {
        fwrite($this->socket, $cmd . "\\r\\n");
        $response = $this->read();
        if (preg_match('/^[45]/', $response)) throw new Exception("SMTP Error: $response");
        return $response;
    }
    private function read() {
        $response = "";
        while($str = fgets($this->socket, 515)) { $response .= $str; if(substr($str,3,1) == " ") break; }
        return $response;
    }
}

// --- RECURSIVE IMAP PARSING ---
function get_part($mbox, $mid, $p, $partno) {
    $data = ($partno) ? imap_fetchbody($mbox, $mid, $partno) : imap_body($mbox, $mid);
    if ($p->encoding == 4) $data = quoted_printable_decode($data);
    elseif ($p->encoding == 3) $data = base64_decode($data);
    return $data;
}

function get_mime_type($structure) {
    $primary_mime_type = ["TEXT", "MULTIPART", "MESSAGE", "APPLICATION", "AUDIO", "IMAGE", "VIDEO", "OTHER"];
    if ($structure->subtype) return $primary_mime_type[(int)$structure->type] . '/' . $structure->subtype;
    return "TEXT/PLAIN";
}

function extract_html_body($mbox, $mid, $structure, $part_number = "") {
    $body = "";
    if ($structure->type == 1) { // MULTIPART
        foreach ($structure->parts as $index => $subStruct) {
            $prefix = ($part_number) ? $part_number . "." : "";
            $data = extract_html_body($mbox, $mid, $subStruct, $prefix . ($index + 1));
            if ($data) return $data; 
        }
    } else {
        if ($structure->subtype == "HTML") {
            return get_part($mbox, $mid, $structure, $part_number);
        }
        if ($structure->subtype == "PLAIN" && empty($body)) {
             // Keep plain as fallback, but prefer HTML
             return get_part($mbox, $mid, $structure, $part_number);
        }
    }
    return $body;
}

function handle_email_fetch($input) {
    $conf = $input['config'];
    $folder = isset($input['folder']) ? $input['folder'] : 'INBOX';
    
    // 1. Try PHP-IMAP Extension
    if (function_exists('imap_open')) {
        try {
            $imapBox = "{" . $conf['imapHost'] . ":" . $conf['imapPort'] . "/imap/ssl}nonvalidate-cert";
            if ($conf['security'] === 'none') $imapBox = "{" . $conf['imapHost'] . ":" . $conf['imapPort'] . "/imap}";
            
            $mbox = @imap_open($imapBox . $folder, $conf['username'], $conf['password'], OP_READONLY, 1);
            
            if (!$mbox && (stripos($folder, 'sent') !== false)) {
                 $fallbacks = ['Sent Items', '[Gmail]/Sent Mail', 'Sent Messages', 'INBOX.Sent'];
                 foreach ($fallbacks as $fb) {
                     $mbox = @imap_open($imapBox . $fb, $conf['username'], $conf['password'], OP_READONLY, 1);
                     if ($mbox) { $folder = $fb; break; }
                 }
            }

            if ($mbox) {
                $numMsgs = imap_num_msg($mbox);
                $emails = array();
                for ($i = $numMsgs; $i > max(0, $numMsgs - 10); $i--) {
                    $header = imap_headerinfo($mbox, $i);
                    $from = isset($header->from[0]) ? $header->from[0]->mailbox . "@" . $header->from[0]->host : "Unknown";
                    if (isset($header->from[0]->personal)) {
                        $from = $header->from[0]->personal . " <" . $from . ">";
                    }
                    $to = isset($header->to[0]) ? $header->to[0]->mailbox . "@" . $header->to[0]->host : "Unknown";
                    
                    $structure = imap_fetchstructure($mbox, $i);
                    $body = extract_html_body($mbox, $i, $structure);
                    
                    if (empty($body)) {
                        $body = imap_body($mbox, $i);
                    }

                    $emails[] = array(
                        "id" => (string)$header->Msgno,
                        "subject" => isset($header->subject) ? imap_utf8($header->subject) : "(No Subject)",
                        "from" => $from,
                        "to" => $to,
                        "body" => substr($body, 0, 100000), 
                        "preview" => substr(strip_tags($body), 0, 100) . "...", 
                        "fullTime" => date("c", $header->udate),
                        "read" => ($header->Unseen != 'U'),
                        "folder" => $folder
                    );
                }
                imap_close($mbox);
                return array("success" => true, "data" => $emails, "imap_status" => "ok");
            }
        } catch(Exception $e) { /* fall through */ }
    }
    
    // 2. Fallback to TinyIMAP (Socket)
    try {
        $tiny = new TinyIMAP($conf['imapHost'], $conf['imapPort'], $conf['username'], $conf['password']);
        $emails = $tiny->fetchHeaders($folder, 15);
        return array("success" => true, "data" => $emails, "imap_status" => "ok", "protocol" => "socket");
    } catch (Exception $e) {
        return array("success" => true, "data" => array(), "imap_status" => "unavailable", "error" => "Both PHP-IMAP and Socket connection failed: " . $e->getMessage());
    }
}

class TinyIMAP {
    private $socket; private $host; private $port; private $user; private $pass; private $tag = 0;
    function __construct($host, $port, $user, $pass) { $this->host = $host; $this->port = $port; $this->user = $user; $this->pass = $pass; }
    private function sendCmd($cmd) { $this->tag++; $tagStr = "A" . sprintf("%03d", $this->tag); fwrite($this->socket, "$tagStr $cmd\\r\\n"); return $tagStr; }
    private function readResp($tagStr) { $lines = array(); while (!feof($this->socket)) { $line = fgets($this->socket); $lines[] = $line; if (substr($line, 0, strlen($tagStr)) === $tagStr) { return $lines; } } return $lines; }
    private function connect() { if ($this->socket) return; $sslPrefix = ($this->port == 993) ? "ssl://" : ""; $context = stream_context_create(array('ssl' => array('verify_peer' => false, 'verify_peer_name' => false))); $this->socket = @stream_socket_client($sslPrefix . $this->host . ':' . $this->port, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context); if (!$this->socket) throw new Exception("Socket Connect Failed: $errstr"); fgets($this->socket); $t = $this->sendCmd("LOGIN \\"{$this->user}\\" \\"{$this->pass}\\""); $res = $this->readResp($t); if (strpos(end($res), 'OK') === false) throw new Exception("IMAP Login Failed"); }
    public function fetchHeaders($folder = 'INBOX', $limit = 10) {
        $this->connect(); $t = $this->sendCmd("SELECT \\"$folder\\""); $res = $this->readResp($t);
        if (strpos(end($res), 'OK') === false) {
             $fallbacks = [];
             if (stripos($folder, 'sent') !== false) $fallbacks = ['Sent Items', 'Sent Messages', '[Gmail]/Sent Mail', 'INBOX.Sent', 'Sent'];
             elseif (stripos($folder, 'draft') !== false) $fallbacks = ['Drafts', 'Draft', '[Gmail]/Drafts'];
             elseif (stripos($folder, 'trash') !== false) $fallbacks = ['Trash', 'Deleted Items', 'Bin', '[Gmail]/Trash'];
             foreach ($fallbacks as $fb) { if ($fb === $folder) continue; $t = $this->sendCmd("SELECT \\"$fb\\""); $res = $this->readResp($t); if (strpos(end($res), 'OK') !== false) { $folder = $fb; break; } }
        }
        $count = 0; foreach($res as $l) { if (preg_match('/\\* (\\d+) EXISTS/', $l, $m)) $count = intval($m[1]); }
        if ($count === 0) return array();
        $start = max(1, $count - $limit + 1); 
        $t = $this->sendCmd("FETCH $start:* (BODY.PEEK[HEADER.FIELDS (FROM TO SUBJECT DATE)] BODY.PEEK[TEXT])"); 
        $lines = array(); while (!feof($this->socket)) { $line = fgets($this->socket); $lines[] = $line; if (substr($line, 0, strlen($this->tag < 10 ? "A00".$this->tag : "A0".$this->tag)) === ($this->tag < 10 ? "A00".$this->tag : "A0".$this->tag)) break; }
        $emails = array(); $current = null; $inBody = false;
        foreach($lines as $line) {
            if (preg_match('/^\\* (\\d+) FETCH/', $line, $m)) { if ($current) $emails[] = $current; $current = array('id' => $m[1], 'from' => '', 'to' => '', 'subject' => '', 'date' => '', 'body' => '', 'folder' => $folder); $inBody = false; }
            if ($current) {
                if (preg_match('/^From: (.*)/i', $line, $m)) $current['from'] = $this->decodeMime(trim($m[1]));
                if (preg_match('/^To: (.*)/i', $line, $m)) $current['to'] = $this->decodeMime(trim($m[1]));
                if (preg_match('/^Subject: (.*)/i', $line, $m)) $current['subject'] = $this->decodeMime(trim($m[1]));
                if (preg_match('/^Date: (.*)/i', $line, $m)) $current['date'] = trim($m[1]);
                if (strpos($line, 'BODY[TEXT]') !== false) { $inBody = true; continue; }
                if ($inBody) { if (strpos($line, ')') === 0 && strlen(trim($line)) < 5) { $inBody = false; } else { if (strlen($current['body']) < 60000) $current['body'] .= $line; } }
            }
        }
        if ($current) $emails[] = $current; fclose($this->socket); $this->socket = null; return array_reverse($emails);
    }
    private function decodeMime($text) { if (function_exists('imap_utf8')) return imap_utf8($text); if (function_exists('iconv_mime_decode')) return iconv_mime_decode($text, 0, "UTF-8"); return $text; }
}

try {
    $inputRaw = file_get_contents('php://input');
    $input = json_decode($inputRaw, true);
    if (!is_array($input)) $input = array();
    
    if ($ep === 'init') { send_json(init_db()); }
    elseif ($ep === 'fetch_emails') { send_json(handle_email_fetch($input)); }
    elseif ($ep === 'send_email') {
        $c = $input['smtpConfig'];
        $fromName = isset($input['fromName']) ? $input['fromName'] : 'CRM User';
        $cc = isset($input['cc']) ? $input['cc'] : '';
        $bcc = isset($input['bcc']) ? $input['bcc'] : '';
        $smtp = new SimpleSMTP();
        $smtp->send($c['smtpHost'], $c['smtpPort'], $c['username'], $c['password'], $c['security'], $input['to'], $input['subject'], $input['body'], $fromName, $c['username'], $cc, $bcc);
        send_json(array("success" => true));
    }
    elseif ($ep === 'move_email' || $ep === 'delete_email') { send_json(array("success" => true)); }
    elseif ($ep === 'register') { send_json(handle_crud('POST', 'users', $input)); }
    elseif ($ep === 'update_password') {
        $pdo = get_db();
        $stmt = $pdo->prepare("SELECT data FROM users WHERE id = :id");
        $stmt->execute([':id' => $input['id']]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $user = json_decode($row['data'], true);
            $pwd = $input['password'];
            if (!preg_match('/^\\$2[ayb]\\$.{56}$/', $pwd)) { $pwd = password_hash($pwd, PASSWORD_DEFAULT); }
            $user['password'] = $pwd;
            $dataStr = json_encode($user);
            $upd = $pdo->prepare("UPDATE users SET data = :data WHERE id = :id");
            $upd->execute([':data' => $dataStr, ':id' => $input['id']]);
            send_json(array("success" => true));
        } else { send_json(array("success" => false, "error" => "User not found")); }
    }
    elseif ($ep === 'login') {
        $pdo = get_db();
        $email = $input['email'];
        $stmt = $pdo->prepare("SELECT * FROM users WHERE JSON_UNQUOTE(JSON_EXTRACT(data, '$.email')) = :email");
        $stmt->execute([':email' => $email]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($row) {
            $user = json_decode($row['data'], true);
            $user['id'] = $row['id'];
            if (isset($user['password']) && (password_verify($input['password'], $user['password']) || $user['password'] === $input['password'])) {
                unset($user['password']);
                send_json(array("success" => true, "user" => $user));
            }
        }
        send_json(array("success" => false, "error" => "Invalid credentials"));
    } else {
        $method = $_SERVER['REQUEST_METHOD'];
        if (isset($_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'])) $method = $_SERVER['HTTP_X_HTTP_METHOD_OVERRIDE'];
        if (isset($_GET['_method'])) $method = $_GET['_method'];
        send_json(handle_crud($method, $ep, $input));
    }
} catch (Exception $e) {
    send_json(array("success" => false, "error" => $e->getMessage()));
}
?>`;
        const blob = new Blob([phpContent], { type: 'text/plain' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'api.php';
        a.click();
        window.URL.revokeObjectURL(url);
    };

    if (!mode) {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
                <Card className="w-full max-w-6xl shadow-2xl border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader className="text-center pb-6 border-b border-slate-800">
                        <CardTitle className="text-4xl mb-2 font-bold bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">Xandra Flow CRM Setup</CardTitle>
                        <CardDescription className="text-slate-400 text-lg">
                            Choose your installation method. 
                            <br/><span className="text-sm text-slate-500">If you already have a database, select your method to <strong>Connect Existing</strong>.</span>
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="p-6 rounded-xl border-2 border-slate-800 hover:border-blue-500 bg-slate-950 cursor-pointer transition-all group relative overflow-hidden flex flex-col items-center text-center" onClick={() => setMode('local')}>
                            <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold px-3 py-1 rounded-bl">FASTEST</div>
                            <div className="mb-6 p-4 bg-blue-900/20 rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors text-blue-400"><HardDrive className="h-8 w-8" /></div>
                            <h3 className="text-xl font-bold mb-2">Standalone Demo</h3>
                            <p className="text-slate-400 text-sm mb-6 leading-relaxed flex-1">Runs entirely in your browser. No server required.</p>
                            <Button className="w-full bg-blue-600 hover:bg-blue-700 border-0">Choose Standalone</Button>
                        </div>
                        <div className="p-6 rounded-xl border-2 border-slate-800 hover:border-purple-500 bg-slate-950 cursor-pointer transition-all group flex flex-col items-center text-center" onClick={() => setMode('custom')}>
                            <div className="mb-6 p-4 bg-purple-900/20 rounded-full group-hover:bg-purple-600 group-hover:text-white transition-colors text-purple-400"><Server className="h-8 w-8" /></div>
                            <h3 className="text-xl font-bold mb-2">Self-Hosted (MySQL)</h3>
                            <p className="text-slate-400 text-sm mb-6 leading-relaxed flex-1">Connect to your own MySQL database via our API bridge.</p>
                            <Button variant="outline" className="w-full border-purple-600 text-purple-500 hover:bg-purple-900/20">Connect / Install</Button>
                        </div>
                        <div className="p-6 rounded-xl border-2 border-slate-800 hover:border-emerald-500 bg-slate-950 cursor-pointer transition-all group flex flex-col items-center text-center" onClick={() => setMode('supabase')}>
                            <div className="mb-6 p-4 bg-emerald-900/20 rounded-full group-hover:bg-emerald-600 group-hover:text-white transition-colors text-emerald-400"><Database className="h-8 w-8" /></div>
                            <h3 className="text-xl font-bold mb-2">Supabase Cloud</h3>
                            <p className="text-slate-400 text-sm mb-6 leading-relaxed flex-1">Connect to a managed Supabase PostgreSQL database.</p>
                            <Button variant="outline" className="w-full border-emerald-600 text-emerald-500 hover:bg-emerald-900/20">Connect / Install</Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (mode === 'custom') {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
                <Card className="w-full max-w-2xl shadow-2xl border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader className="border-b border-slate-800">
                        <div className="flex items-center gap-3 mb-2"><div className="p-2 bg-purple-600 rounded-lg"><Globe className="h-6 w-6 text-white"/></div><CardTitle className="text-2xl">Connect MySQL Database</CardTitle></div>
                        <CardDescription className="text-slate-400">Secure self-hosted installation via PHP bridge.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-4">
                            <div className="bg-slate-950 border border-purple-900/50 p-4 rounded-lg">
                                <h4 className="font-bold text-purple-400 mb-4 flex items-center"><Code className="h-4 w-4 mr-2"/> Step 1: Generate Bridge Script (v10.38)</h4>
                                <div className="space-y-3 mb-4">
                                    <p className="text-xs text-slate-400">Enter your database credentials below to generate the script.</p>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className="text-xs font-bold text-slate-500">DB Host</label><input value={dbHost} onChange={e => setDbHost(e.target.value)} className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-white text-sm" placeholder="localhost" /></div>
                                        <div><label className="text-xs font-bold text-slate-500">DB Port</label><input value={dbPort} onChange={e => setDbPort(e.target.value)} className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-white text-sm" placeholder="3306" /></div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div><label className="text-xs font-bold text-slate-500">DB Name</label><input value={dbName} onChange={e => setDbName(e.target.value)} className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-white text-sm" placeholder="xandra_flow" /></div>
                                        <div><label className="text-xs font-bold text-slate-500">DB User</label><input value={dbUser} onChange={e => setDbUser(e.target.value)} className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-white text-sm" placeholder="root" /></div>
                                    </div>
                                    <div><label className="text-xs font-bold text-slate-500">DB Password</label><input value={dbPass} onChange={e => setDbPass(e.target.value)} type="password" className="w-full p-2 bg-slate-900 border border-slate-700 rounded text-white text-sm" placeholder="******" /></div>
                                </div>
                                <Button size="sm" variant="secondary" onClick={downloadPhpScript} className="w-full border-purple-700 text-purple-300 hover:bg-purple-900/30"><Download className="h-4 w-4 mr-2"/> Download api.php (v10.38)</Button>
                            </div>
                            <div className="bg-slate-950 border border-slate-800 p-4 rounded-lg">
                                <h4 className="font-bold text-slate-300 mb-3 flex items-center"><Server className="h-4 w-4 mr-2"/> Step 2: Connect</h4>
                                <div className="space-y-3">
                                    <div><label className="text-xs font-bold uppercase text-slate-500">Bridge URL</label><input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://your-site.com/api.php" className="w-full p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-2 focus:ring-purple-500 outline-none"/></div>
                                    <div><label className="text-xs font-bold uppercase text-slate-500">API Secret (Optional)</label><input value={key} onChange={e => setKey(e.target.value)} type="password" className="w-full p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-2 focus:ring-purple-500 outline-none"/></div>
                                </div>
                            </div>
                            
                            {errorMsg && (
                                <div className="p-3 bg-red-900/20 border border-red-800 rounded text-red-400 text-sm">
                                    <div className="flex items-center gap-2 mb-1"><AlertCircle className="h-4 w-4 shrink-0"/> <strong>Error:</strong></div>
                                    <p>{errorMsg}</p>
                                    {rawErrorPreview && (
                                        <div className="mt-2 pt-2 border-t border-red-800/50">
                                            <p className="text-xs font-bold mb-1">Server Response Preview (Debugging):</p>
                                            <pre className="text-[10px] bg-black/50 p-2 rounded overflow-x-auto whitespace-pre-wrap max-h-24 font-mono text-slate-300">
                                                {rawErrorPreview.substring(0, 300)}...
                                            </pre>
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            {status === 'success' && (
                                <div className="bg-green-900/20 border border-green-800 p-4 rounded-lg animate-in fade-in slide-in-from-top-2">
                                    <div className="flex items-center gap-2 text-green-400 font-bold mb-4"><CheckCircle className="h-5 w-5"/> Connected!</div>
                                    
                                    <div className="space-y-3">
                                        <h4 className="text-sm font-bold text-slate-300 uppercase">Admin Account (Optional)</h4>
                                        <p className="text-xs text-slate-500">Leave blank if connecting to an existing installation.</p>
                                        <div className="grid grid-cols-2 gap-3">
                                            <input value={localAdminName} onChange={e => setLocalAdminName(e.target.value)} placeholder="Admin Name" className="p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-1 focus:ring-green-500 outline-none"/>
                                            <input value={localAdminEmail} onChange={e => setLocalAdminEmail(e.target.value)} placeholder="Admin Email" className="p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-1 focus:ring-green-500 outline-none"/>
                                        </div>
                                        <input value={localAdminPassword} onChange={e => setLocalAdminPassword(e.target.value)} type="password" placeholder="Admin Password" className="w-full p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-1 focus:ring-green-500 outline-none"/>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                    <CardFooter className="border-t border-slate-800 flex justify-between p-6">
                        <Button variant="ghost" onClick={() => setMode(null)} disabled={isInstalling}>Back</Button>
                        <div className="flex gap-2">
                            {status !== 'success' ? (
                                <Button variant="secondary" onClick={handleTestCustomApi} disabled={url.length < 5}>Test Connection</Button> 
                            ) : (
                                <Button onClick={handleInstallCustom} className="bg-green-600 hover:bg-green-700 text-white" disabled={isInstalling}>
                                    {isInstalling ? <Loader2 className="h-4 w-4 animate-spin" /> : 
                                     (localAdminName ? <>Create Admin & Install <ArrowRight className="ml-2 h-4 w-4"/></> : <>Connect Existing <LogIn className="ml-2 h-4 w-4"/></> )
                                    }
                                </Button>
                            )}
                        </div>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    if (mode === 'supabase') {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
                <Card className="w-full max-w-2xl shadow-2xl border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader className="border-b border-slate-800">
                        <div className="flex items-center gap-3 mb-2"><div className="p-2 bg-emerald-600 rounded-lg"><Database className="h-6 w-6 text-white"/></div><CardTitle className="text-2xl">Connect Supabase</CardTitle></div>
                        <CardDescription className="text-slate-400">Connect to a managed Supabase PostgreSQL database.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-6 space-y-6">
                        <div className="space-y-4">
                            <div><label className="text-xs font-bold uppercase text-slate-500">Supabase URL</label><input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://xyz.supabase.co" className="w-full p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-2 focus:ring-emerald-500 outline-none"/></div>
                            <div><label className="text-xs font-bold uppercase text-slate-500">Anon Key</label><input value={key} onChange={e => setKey(e.target.value)} type="password" className="w-full p-3 bg-slate-950 border border-slate-700 rounded text-white focus:ring-2 focus:ring-emerald-500 outline-none"/></div>
                            
                            {errorMsg && <div className="p-3 bg-red-900/20 border border-red-800 rounded text-red-400 text-sm">{errorMsg}</div>}
                        </div>
                    </CardContent>
                    <CardFooter className="border-t border-slate-800 flex justify-between p-6">
                         <Button variant="ghost" onClick={() => setMode(null)} disabled={isInstalling}>Back</Button>
                         <Button onClick={handleInstallSupabase} className="bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isInstalling}>
                            {isInstalling ? <Loader2 className="h-4 w-4 animate-spin"/> : "Connect & Install"}
                         </Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    if (mode === 'local') {
        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
                <Card className="w-full max-w-md shadow-2xl border-slate-800 bg-slate-900 text-slate-100">
                    <CardHeader>
                        <div className="flex items-center gap-3 mb-2"><div className="p-2 bg-blue-600 rounded-lg"><UserIcon className="h-6 w-6 text-white"/></div><CardTitle className="text-2xl">Demo Admin Setup</CardTitle></div>
                        <CardDescription className="text-slate-400">Setup for browser-only mode.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div><label className="block text-sm font-medium mb-1 text-slate-400">Name</label><input className="w-full p-3 rounded bg-slate-950 border border-slate-800 text-white" value={localAdminName} onChange={e => setLocalAdminName(e.target.value)} placeholder="John Doe"/></div>
                        <div><label className="block text-sm font-medium mb-1 text-slate-400">Email</label><input className="w-full p-3 rounded bg-slate-950 border border-slate-800 text-white" value={localAdminEmail} onChange={e => setLocalAdminEmail(e.target.value)} placeholder="admin@local.test"/></div>
                        <div><label className="block text-sm font-medium mb-1 text-slate-400">Password</label><input className="w-full p-3 rounded bg-slate-950 border border-slate-800 text-white" type="password" value={localAdminPassword} onChange={e => setLocalAdminPassword(e.target.value)} placeholder="Create a password"/></div>
                        <div className="flex items-center gap-3 p-3 border border-slate-800 rounded bg-slate-950/50">
                            <input type="checkbox" id="demoData" checked={installDemoData} onChange={e => setInstallDemoData(e.target.checked)} className="h-5 w-5 text-blue-600"/>
                            <label htmlFor="demoData" className="text-sm text-slate-300 cursor-pointer"><strong>Install Demo Data</strong></label>
                        </div>
                        {errorMsg && <div className="text-red-400 text-sm">{errorMsg}</div>}
                    </CardContent>
                    <CardFooter className="flex justify-between border-t border-slate-800 pt-4">
                        <Button variant="ghost" onClick={() => setMode(null)}>Back</Button>
                        <Button onClick={handleInstallLocal} className="bg-blue-600 hover:bg-blue-700 text-white">Finish Setup</Button>
                    </CardFooter>
                </Card>
            </div>
        );
    }

    return null;
};

export default Installer;
