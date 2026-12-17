import { CommandDomain, CommandEntry, CommandOS, DifficultyLevel, ShellPack } from '../../../types/game';
import { LINUX_COMMANDS } from './linuxCommands';

type CompactOsCmd = [string, CommandOS, CommandDomain, 1 | 2 | 3 | 4, string, string];

/**
 * 125+ Commandes Windows (CMD & PowerShell) + 85+ Commandes Cisco IOS
 * Combinées avec nos 270+ Commandes Linux = 480+ commandes réelles !
 */
const WINDOWS_AND_CISCO_RAW: CompactOsCmd[] = [
  // ======================== WINDOWS CMD & POWERSHELL (~120 commandes) ========================
  // Network
  ['ipconfig', 'windows', 'network', 2, 'Configuration IP, DNS et baux DHCP Windows', 'ipconfig /all'],
  ['tracert', 'windows', 'network', 2, 'Trace le routage réseau Windows saut par saut', 'tracert -d 8.8.8.8'],
  ['pathping', 'windows', 'network', 3, 'Analyse latence et perte de paquets par routeur', 'pathping -n 1.1.1.1'],
  ['netsh', 'windows', 'network', 3, 'Administration réseau, pare-feu et Wi-Fi Windows', 'netsh advfirewall set allprofiles state on'],
  ['nbtstat', 'windows', 'network', 2, 'Statistiques NetBIOS sur TCP/IP', 'nbtstat -n'],
  ['net', 'windows', 'network', 2, 'Gestion partages SMB, comptes et services réseau', 'net use Z: \\\\server\\share /persistent:yes'],
  ['mstsc', 'windows', 'network', 2, 'Lance une session Bureau à distance RDP', 'mstsc /v:192.168.1.50 /admin'],
  ['winrm', 'windows', 'network', 3, 'Configuration Windows Remote Management', 'winrm quickconfig -quiet'],
  ['bitsadmin', 'windows', 'network', 3, 'Transferts réseau intelligents en arrière-plan', 'bitsadmin /list /allusers'],
  ['get-netipaddress', 'windows', 'network', 2, 'PowerShell : liste toutes les adresses IP', 'Get-NetIPAddress -AddressFamily IPv4 | Format-Table'],
  ['get-netipconfiguration', 'windows', 'network', 2, 'PowerShell : détails passerelle et DNS', 'Get-NetIPConfiguration -Detailed'],
  ['get-nettcpconnection', 'windows', 'network', 3, 'PowerShell : sockets TCP actives (équivalent ss)', 'Get-NetTCPConnection -State Listen | Sort-Object LocalPort'],
  ['test-netconnection', 'windows', 'network', 3, 'PowerShell : diagnostic port TCP et route', 'Test-NetConnection -ComputerName 10.0.0.1 -Port 443'],
  ['tnc', 'windows', 'network', 2, 'Alias rapide de Test-NetConnection', 'tnc 192.168.1.1 -Port 3389'],
  ['resolve-dnsname', 'windows', 'network', 2, 'PowerShell : requête DNS détaillée', 'Resolve-DnsName -Name microsoft.com -Type MX'],
  ['clear-dnsclientcache', 'windows', 'network', 2, 'PowerShell : vide le cache DNS local', 'Clear-DnsClientCache'],
  ['new-netfirewallrule', 'windows', 'network', 3, 'PowerShell : crée une règle pare-feu Windows', 'New-NetFirewallRule -DisplayName "Block22" -Direction Inbound -LocalPort 22 -Action Block'],
  ['get-netfirewallrule', 'windows', 'network', 2, 'PowerShell : audite les règles pare-feu actives', 'Get-NetFirewallRule -Enabled True | Select-Object DisplayName'],
  ['invoke-webrequest', 'windows', 'network', 2, 'PowerShell : requête HTTP/HTTPS complète', 'Invoke-WebRequest -Uri https://api.local/status -UseBasicParsing'],
  ['iwr', 'windows', 'network', 2, 'Alias PowerShell Invoke-WebRequest', 'iwr https://status.local/health'],
  ['invoke-restmethod', 'windows', 'network', 3, 'PowerShell : consomme une API REST JSON', 'Invoke-RestMethod -Method Get -Uri https://api.local/nodes'],
  ['irm', 'windows', 'network', 2, 'Alias PowerShell Invoke-RestMethod', 'irm https://api.local/v1/info'],
  ['get-smbshare', 'windows', 'network', 2, 'PowerShell : liste les partages réseau SMB', 'Get-SmbShare | Format-Table Name,Path'],
  ['enter-pssession', 'windows', 'network', 3, 'PowerShell : shell distant WinRM interactif', 'Enter-PSSession -ComputerName SRV-AD01'],
  ['invoke-command', 'windows', 'network', 3, 'PowerShell : exécute un script sur N serveurs distants', 'Invoke-Command -ComputerName SRV01,SRV02 -ScriptBlock { hostname }'],

  // System
  ['taskkill', 'windows', 'system', 2, 'Force l\'arrêt immédiat d\'un processus par PID ou nom', 'taskkill /F /IM explorer.exe /T'],
  ['sfc', 'windows', 'system', 3, 'Vérifie et répare les fichiers système Windows', 'sfc /scannow'],
  ['dism', 'windows', 'system', 3, 'Répare l\'image système Windows et les composants', 'dism /Online /Cleanup-Image /RestoreHealth'],
  ['chkdsk', 'windows', 'system', 3, 'Analyse et répare les secteurs disque NTFS', 'chkdsk C: /f /r'],
  ['diskpart', 'windows', 'system', 3, 'Partitionnement avancé des disques Windows', 'diskpart /s layout.txt'],
  ['reg', 'windows', 'system', 3, 'Interroge et modifie la base de registre Windows', 'reg query HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run'],
  ['sc', 'windows', 'system', 2, 'Contrôle les services Windows (Service Control)', 'sc stop wuauserv && sc config wuauserv start= disabled'],
  ['wmic', 'windows', 'system', 3, 'Interface CLI Windows Management Instrumentation', 'wmic os get caption,version,lastbootuptime'],
  ['icacls', 'windows', 'system', 3, 'Gère les permissions NTFS avancées ACL', 'icacls C:\\Srv /grant Administrators:F /T'],
  ['takeown', 'windows', 'system', 2, 'Prend possession administrative d\'un fichier', 'takeown /F C:\\Windows\\System32\\target.dll /A'],
  ['gpupdate', 'windows', 'system', 2, 'Force la mise à jour des stratégies de groupe GPO', 'gpupdate /force'],
  ['gpresult', 'windows', 'system', 2, 'Rapport des stratégies Active Directory appliquées', 'gpresult /r /scope computer'],
  ['bcdedit', 'windows', 'system', 3, 'Modifie le gestionnaire de démarrage Windows BCD', 'bcdedit /enum all'],
  ['schtasks', 'windows', 'system', 3, 'Planificateur de tâches Windows en ligne de commande', 'schtasks /query /fo TABLE /nh'],
  ['winget', 'windows', 'system', 2, 'Gestionnaire de paquets officiel Windows', 'winget upgrade --all --silent'],
  ['choco', 'windows', 'system', 2, 'Gestionnaire de paquets Chocolatey', 'choco install -y git vscode'],
  ['msiexec', 'windows', 'system', 2, 'Installe ou désinstalle des paquets Windows .msi', 'msiexec /i setup.msi /qn /norestart'],
  ['certutil', 'windows', 'system', 3, 'Gestion certificats PKI et hash cryptographique', 'certutil -hashfile payload.exe SHA256'],
  ['cipher', 'windows', 'system', 3, 'Chiffrement EFS et effacement sécurisé espace libre', 'cipher /w:C:\\Temp'],
  ['vssadmin', 'windows', 'system', 3, 'Gère les clichés instantanés Volume Shadow Copy', 'vssadmin list shadows'],
  ['powercfg', 'windows', 'system', 2, 'Configure l\'énergie, veille et diagnostics batterie', 'powercfg /energy /output report.html'],
  ['runas', 'windows', 'system', 2, 'Exécute un programme sous un autre compte Admin', 'runas /user:Administrator cmd.exe'],
  ['powershell', 'windows', 'system', 2, 'Lance le moteur PowerShell avec commandes', 'powershell -ExecutionPolicy Bypass -Command "Get-Date"'],
  ['pwsh', 'windows', 'system', 2, 'Lance PowerShell Core moderne multiplateforme', 'pwsh -NoProfile -Command "Get-Process"'],
  ['cmd', 'windows', 'system', 1, 'Ouvre l\'interpréteur de commandes Windows CMD', 'cmd /c "echo READY"'],
  ['stop-process', 'windows', 'system', 2, 'PowerShell : tue un processus instantanément', 'Stop-Process -Name notepad -Force'],
  ['restart-service', 'windows', 'system', 2, 'PowerShell : redémarre un service système', 'Restart-Service -Name Spooler -Force'],
  ['stop-service', 'windows', 'system', 2, 'PowerShell : arrête un service Windows', 'Stop-Service -Name wuauserv -Force'],
  ['start-service', 'windows', 'system', 2, 'PowerShell : démarre un service Windows', 'Start-Service -Name WinRM'],
  ['set-executionpolicy', 'windows', 'system', 3, 'PowerShell : ajuste la politique d\'exécution scripts', 'Set-ExecutionPolicy RemoteSigned -Scope CurrentUser'],
  ['restart-computer', 'windows', 'system', 2, 'PowerShell : redémarre la machine immédiatement', 'Restart-Computer -Force'],
  ['stop-computer', 'windows', 'system', 2, 'PowerShell : éteint la machine Windows', 'Stop-Computer -Force'],
  ['get-aduser', 'windows', 'system', 3, 'Active Directory : interroge les comptes utilisateurs', 'Get-ADUser -Filter * -Properties LastLogonDate'],
  ['get-acl', 'windows', 'system', 2, 'PowerShell : inspecte les permissions NTFS', 'Get-Acl C:\\ProgramData | Format-List'],
  ['set-acl', 'windows', 'system', 3, 'PowerShell : applique une liste de contrôle d\'accès', 'Set-Acl -Path C:\\App -AclObject $acl'],

  // Text & Files
  ['dir', 'windows', 'text', 1, 'Liste les fichiers et sous-dossiers Windows', 'dir /a /s /b C:\\Logs'],
  ['robocopy', 'windows', 'text', 3, 'Copie robuste multithread miroir de fichiers', 'robocopy C:\\Data D:\\Backup /MIR /MT:16 /R:2'],
  ['xcopy', 'windows', 'text', 2, 'Copie récursive de répertoires et attributs', 'xcopy C:\\Src D:\\Dst /E /H /C /I'],
  ['copy', 'windows', 'text', 1, 'Copie un ou plusieurs fichiers CMD', 'copy /Y app.conf app.conf.bak'],
  ['move', 'windows', 'text', 1, 'Déplace ou renomme fichiers CMD', 'move /Y old.log archive\\'],
  ['del', 'windows', 'text', 1, 'Supprime des fichiers en ligne de commande CMD', 'del /F /Q C:\\Temp\\*.tmp'],
  ['erase', 'windows', 'text', 1, 'Efface des fichiers système CMD', 'erase /S /Q *.bak'],
  ['rd', 'windows', 'text', 1, 'Supprime un dossier et son arborescence CMD', 'rd /S /Q C:\\Temp\\Cache'],
  ['md', 'windows', 'text', 1, 'Crée un répertoire Windows CMD', 'md C:\\Ops\\Logs'],
  ['ren', 'windows', 'text', 1, 'Renomme un fichier ou dossier Windows', 'ren error.log error.old'],
  ['attrib', 'windows', 'text', 2, 'Modifie les attributs caché/système/lecture seule', 'attrib -h -s -r C:\\boot.ini'],
  ['findstr', 'windows', 'text', 2, 'Recherche regex dans fichiers (grep Windows)', 'findstr /S /I /N "ERROR CRITICAL" C:\\Logs\\*.log'],
  ['fc', 'windows', 'text', 2, 'Compare deux fichiers texte ou binaires Windows', 'fc /N config.old config.new'],
  ['comp', 'windows', 'text', 1, 'Compare deux fichiers octet par octet', 'comp a.bin b.bin'],
  ['more', 'windows', 'text', 1, 'Affiche la sortie page par page', 'type C:\\Windows\\System32\\drivers\\etc\\hosts | more'],
  ['clip', 'windows', 'text', 1, 'Redirige une sortie commande vers le presse-papiers', 'ipconfig | clip'],
  ['get-childitem', 'windows', 'text', 2, 'PowerShell : explore l\'arborescence fichiers/registre', 'Get-ChildItem -Path C:\\Logs -Recurse -Filter *.log'],
  ['gci', 'windows', 'text', 1, 'Alias PowerShell Get-ChildItem', 'gci -Recurse *.json'],
  ['get-content', 'windows', 'text', 2, 'PowerShell : lit un fichier en direct (-Wait)', 'Get-Content C:\\Logs\\app.log -Tail 30 -Wait'],
  ['select-string', 'windows', 'text', 3, 'PowerShell : recherche regex puissante dans fichiers', 'Select-String -Path C:\\Logs\\*.log -Pattern "Exception|Fatal"'],
  ['where-object', 'windows', 'text', 3, 'PowerShell : filtre les objets dans un pipeline', 'Get-Process | Where-Object { $_.CPU -gt 50 }'],
  ['foreach-object', 'windows', 'text', 3, 'PowerShell : itère sur chaque objet du pipeline', 'Get-ChildItem *.log | ForEach-Object { $_.Length }'],
  ['select-object', 'windows', 'text', 2, 'PowerShell : sélectionne des propriétés précises', 'Get-Process | Select-Object -First 10 Name,CPU'],
  ['sort-object', 'windows', 'text', 2, 'PowerShell : trie des objets par propriété', 'Get-Process | Sort-Object WorkingSet -Descending'],
  ['format-table', 'windows', 'text', 2, 'PowerShell : formate la sortie en tableau propre', 'Get-Service | Format-Table -AutoSize'],
  ['export-csv', 'windows', 'text', 2, 'PowerShell : exporte un pipeline vers CSV', 'Get-Process | Export-Csv procs.csv -NoTypeInformation'],
  ['convertto-json', 'windows', 'text', 2, 'PowerShell : sérialise des objets en JSON', 'Get-Service | Select-Object -First 5 | ConvertTo-Json'],
  ['compress-archive', 'windows', 'text', 2, 'PowerShell : crée une archive ZIP', 'Compress-Archive -Path C:\\Logs -DestinationPath logs.zip'],
  ['expand-archive', 'windows', 'text', 2, 'PowerShell : extrait une archive ZIP', 'Expand-Archive -Path release.zip -DestinationPath C:\\App'],

  // Monitoring
  ['tasklist', 'windows', 'monitoring', 2, 'Liste tous les processus Windows et mémoire utilisée', 'tasklist /V /FI "STATUS eq running"'],
  ['systeminfo', 'windows', 'monitoring', 2, 'Inventaire complet OS, hotfixes, RAM et uptime', 'systeminfo | findstr /B /C:"OS" /C:"System"'],
  ['driverquery', 'windows', 'monitoring', 2, 'Liste tous les pilotes noyau Windows chargés', 'driverquery /V /FO TABLE'],
  ['wevtutil', 'windows', 'monitoring', 3, 'Interroge les journaux d\'événements Windows', 'wevtutil qe System /c:10 /rd:true /f:text'],
  ['cls', 'windows', 'monitoring', 1, 'Efface l\'écran de l\'invite CMD', 'cls'],
  ['ver', 'windows', 'monitoring', 1, 'Affiche le numéro de build Windows', 'ver'],
  ['vol', 'windows', 'monitoring', 1, 'Affiche le nom et numéro de série du volume', 'vol C:'],
  ['get-process', 'windows', 'monitoring', 2, 'PowerShell : inspecte les processus actifs', 'Get-Process | Sort-Object CPU -Descending | Select-Object -First 8'],
  ['gps', 'windows', 'monitoring', 1, 'Alias PowerShell Get-Process', 'gps | sort CPU -desc'],
  ['get-service', 'windows', 'monitoring', 2, 'PowerShell : vérifie l\'état des services', 'Get-Service | Where-Object Status -eq Running'],
  ['get-winevent', 'windows', 'monitoring', 3, 'PowerShell : filtre les journaux Event Viewer', 'Get-WinEvent -LogName System -MaxEvents 15'],
  ['get-eventlog', 'windows', 'monitoring', 2, 'PowerShell : lit les erreurs du journal système', 'Get-EventLog -LogName Application -EntryType Error -Newest 10'],
  ['get-computerinfo', 'windows', 'monitoring', 2, 'PowerShell : audit matériel et système complet', 'Get-ComputerInfo | Select-Object OsName,CsProcessors'],
  ['get-volume', 'windows', 'monitoring', 2, 'PowerShell : état et espace libre des partitions', 'Get-Volume | Format-Table DriveLetter,SizeRemaining,HealthStatus'],
  ['get-counter', 'windows', 'monitoring', 3, 'PowerShell : compteurs de performance CPU/RAM en direct', 'Get-Counter "\\Processor(_Total)\\% Processor Time"'],
  ['measure-object', 'windows', 'monitoring', 2, 'PowerShell : calcule somme, moyenne et compte', 'Get-ChildItem | Measure-Object -Property Length -Sum'],
  ['get-hotfix', 'windows', 'monitoring', 2, 'PowerShell : liste les correctifs Windows Update', 'Get-HotFix | Sort-Object InstalledOn -Descending'],

  // ======================== CISCO IOS (NETWORKING CLI - ~75 commandes) ========================
  ['enable', 'cisco', 'system', 1, 'Cisco IOS : passe en mode privilégié EXEC (#)', 'enable'],
  ['configure', 'cisco', 'system', 2, 'Cisco IOS : entre en mode configuration globale', 'configure terminal'],
  ['conf', 'cisco', 'system', 1, 'Cisco IOS : raccourci de configure terminal', 'conf t'],
  ['interface', 'cisco', 'network', 2, 'Cisco IOS : sélectionne une interface réseau', 'interface GigabitEthernet0/1'],
  ['int', 'cisco', 'network', 2, 'Cisco IOS : raccourci de sélection d\'interface', 'int Gi0/0/1'],
  ['no', 'cisco', 'system', 2, 'Cisco IOS : inverse/active un paramètre (no shut)', 'no shutdown'],
  ['switchport', 'cisco', 'network', 3, 'Cisco IOS : configure un port commutateur L2/VLAN', 'switchport mode trunk && switchport trunk allowed vlan 10,20'],
  ['vlan', 'cisco', 'network', 2, 'Cisco IOS : crée et nomme un VLAN réseau', 'vlan 100'],
  ['router', 'cisco', 'network', 3, 'Cisco IOS : active un protocole de routage dynamique', 'router ospf 1'],
  ['network', 'cisco', 'network', 3, 'Cisco IOS : annonce un sous-réseau en OSPF/BGP/EIGRP', 'network 10.0.0.0 0.0.0.255 area 0'],
  ['neighbor', 'cisco', 'network', 3, 'Cisco IOS : déclare un pair BGP ou OSPF', 'neighbor 192.168.100.2 remote-as 65002'],
  ['access-list', 'cisco', 'network', 3, 'Cisco IOS : crée une ACL de filtrage de paquets', 'access-list 101 permit tcp any host 10.0.1.10 eq 443'],
  ['ip', 'cisco', 'network', 2, 'Cisco IOS : configure adressage, route, NAT ou ACL', 'ip route 0.0.0.0 0.0.0.0 192.168.1.1'],
  ['ipv6', 'cisco', 'network', 2, 'Cisco IOS : routage et adressage IPv6', 'ipv6 unicast-routing'],
  ['spanning-tree', 'cisco', 'network', 3, 'Cisco IOS : protection anti-boucles STP / PortFast', 'spanning-tree portfast && spanning-tree bpduguard enable'],
  ['channel-group', 'cisco', 'network', 3, 'Cisco IOS : agrégation de liens EtherChannel LACP', 'channel-group 1 mode active'],
  ['standby', 'cisco', 'network', 3, 'Cisco IOS : haute disponibilité passerelle HSRP', 'standby 10 ip 192.168.10.1'],
  ['vrrp', 'cisco', 'network', 3, 'Cisco IOS : redondance de passerelle VRRP', 'vrrp 10 priority 120'],
  ['encapsulation', 'cisco', 'network', 3, 'Cisco IOS : tagging 802.1Q sur sous-interface', 'encapsulation dot1Q 20'],
  ['description', 'cisco', 'text', 1, 'Cisco IOS : documente une interface switch/routeur', 'description UPLINK_CORE_SWITCH_01'],
  ['speed', 'cisco', 'network', 2, 'Cisco IOS : force la vitesse Ethernet (1000/10000)', 'speed 1000'],
  ['duplex', 'cisco', 'network', 2, 'Cisco IOS : configure le mode Full-Duplex', 'duplex full'],
  ['mtu', 'cisco', 'network', 2, 'Cisco IOS : ajuste la taille Jumbo Frame MTU', 'mtu 9000'],
  ['bandwidth', 'cisco', 'network', 2, 'Cisco IOS : définit la métrique bande passante', 'bandwidth 100000'],
  ['crypto', 'cisco', 'system', 3, 'Cisco IOS : génère clés RSA et tunnels VPN IPsec', 'crypto key generate rsa modulus 2048'],
  ['line', 'cisco', 'system', 2, 'Cisco IOS : sécurise les lignes console et VTY SSH', 'line vty 0 4'],
  ['transport', 'cisco', 'network', 2, 'Cisco IOS : impose SSH uniquement sur VTY', 'transport input ssh'],
  ['login', 'cisco', 'system', 2, 'Cisco IOS : exige l\'authentification locale', 'login local'],
  ['username', 'cisco', 'system', 2, 'Cisco IOS : crée un administrateur privilège 15', 'username netops privilege 15 secret S3cure!'],
  ['banner', 'cisco', 'text', 1, 'Cisco IOS : définit la bannière légale MOTD', 'banner motd # ACCES RESERVE NETOPS #'],
  ['aaa', 'cisco', 'system', 3, 'Cisco IOS : authentification centralisée RADIUS/TACACS+', 'aaa new-model'],
  ['tacacs-server', 'cisco', 'system', 3, 'Cisco IOS : configure le serveur TACACS+', 'tacacs-server host 10.0.0.250'],
  ['ntp', 'cisco', 'monitoring', 2, 'Cisco IOS : synchronise l\'horloge NTP du routeur', 'ntp server 10.0.0.123 prefer'],
  ['snmp-server', 'cisco', 'monitoring', 3, 'Cisco IOS : supervision SNMPv3 vers Zabbix/Grafana', 'snmp-server group NOC v3 priv'],
  ['logging', 'cisco', 'monitoring', 2, 'Cisco IOS : envoie les logs Syslog vers le SIEM', 'logging host 10.0.0.200'],
  ['vrf', 'cisco', 'network', 3, 'Cisco IOS : virtualisation de tables de routage VRF', 'vrf definition PROD_TENANT'],
  ['mpls', 'cisco', 'network', 3, 'Cisco IOS : commutation d\'étiquettes backbone MPLS', 'mpls ip'],
  ['policy-map', 'cisco', 'network', 3, 'Cisco IOS : politique QoS de priorisation trafic', 'policy-map QOS_VOICE'],
  ['class-map', 'cisco', 'network', 3, 'Cisco IOS : classe les paquets VoIP/critiques', 'class-map match-any VOICE_TRAFFIC'],
  ['service-policy', 'cisco', 'network', 3, 'Cisco IOS : applique la QoS sur une interface', 'service-policy output QOS_VOICE'],
  ['wr', 'cisco', 'system', 2, 'Cisco IOS : sauvegarde immédiate en NVRAM (write mem)', 'wr mem'],
  ['write', 'cisco', 'system', 2, 'Cisco IOS : enregistre la running-config en NVRAM', 'write memory'],
  ['reload', 'cisco', 'system', 2, 'Cisco IOS : redémarre le routeur/switch Cisco', 'reload in 5'],
  ['erase', 'cisco', 'system', 2, 'Cisco IOS : efface la startup-config NVRAM', 'erase startup-config'],
  ['show', 'cisco', 'monitoring', 2, 'Cisco IOS : inspecte routes, VLANs, BGP, OSPF, interfaces', 'show ip route && show ip interface brief'],
  ['sh', 'cisco', 'monitoring', 2, 'Cisco IOS : raccourci show (sh run, sh ip int br)', 'sh ip int brief | exclude unassigned'],
  ['debug', 'cisco', 'monitoring', 3, 'Cisco IOS : trace temps réel paquets OSPF/BGP/ICMP', 'debug ip ospf adj'],
  ['undebug', 'cisco', 'monitoring', 2, 'Cisco IOS : coupe immédiatement tous les debugs', 'undebug all'],
  ['u', 'cisco', 'monitoring', 1, 'Cisco IOS : raccourci d\'urgence undebug all', 'u all'],
  ['clear', 'cisco', 'system', 2, 'Cisco IOS : réinitialise sessions BGP, ARP ou compteurs', 'clear ip bgp * soft'],
  ['cdp', 'cisco', 'network', 2, 'Cisco IOS : découverte de voisins Cisco Layer 2', 'cdp run'],
  ['lldp', 'cisco', 'network', 2, 'Cisco IOS : découverte multi-vendeurs IEEE 802.1AB', 'lldp run'],
  ['arp', 'cisco', 'network', 2, 'Cisco IOS : entrée ARP statique ou inspection', 'show arp'],
  ['end', 'cisco', 'monitoring', 1, 'Cisco IOS : revient immédiatement au mode EXEC #', 'end'],
  ['exit', 'cisco', 'monitoring', 1, 'Cisco IOS : quitte le sous-mode courant', 'exit'],
];

export const ALL_COMMANDS: CommandEntry[] = [
  ...LINUX_COMMANDS.map((e) => ({ ...e, os: 'linux' as CommandOS })),
  ...WINDOWS_AND_CISCO_RAW.map(([cmd, os, domain, tier, desc, example]) => ({
    cmd,
    os,
    domain,
    tier,
    desc,
    example,
  })),
];

// Fast lookup maps per OS
export const COMMAND_BY_OS: Record<CommandOS, Map<string, CommandEntry>> = {
  linux: new Map(),
  windows: new Map(),
  cisco: new Map(),
};

ALL_COMMANDS.forEach((entry) => {
  COMMAND_BY_OS[entry.os].set(entry.cmd.toLowerCase(), entry);
});

// Shared cross-OS commands that work naturally in Windows or Cisco too (e.g. ping, ssh, curl, hostname, copy, shutdown, whoami)
const SHARED_LINUX_TO_WINDOWS = ['ping', 'curl', 'ssh', 'scp', 'tar', 'netstat', 'nslookup', 'arp', 'route', 'whoami', 'hostname', 'shutdown', 'echo', 'sort', 'tree', 'mkdir', 'rmdir', 'cd', 'date', 'time', 'git', 'python3', 'node', 'docker', 'kubectl'];
SHARED_LINUX_TO_WINDOWS.forEach((cmd) => {
  if (!COMMAND_BY_OS.windows.has(cmd) && COMMAND_BY_OS.linux.has(cmd)) {
    const base = COMMAND_BY_OS.linux.get(cmd)!;
    COMMAND_BY_OS.windows.set(cmd, { ...base, os: 'windows' });
  }
});

const SHARED_LINUX_TO_CISCO = ['ping', 'traceroute', 'ssh', 'telnet', 'hostname', 'copy', 'shutdown', 'service'];
SHARED_LINUX_TO_CISCO.forEach((cmd) => {
  if (!COMMAND_BY_OS.cisco.has(cmd) && COMMAND_BY_OS.linux.has(cmd)) {
    const base = COMMAND_BY_OS.linux.get(cmd)!;
    COMMAND_BY_OS.cisco.set(cmd, { ...base, os: 'cisco' });
  }
});

export function isTurboPack(pack: ShellPack): boolean {
  return pack === 'linux_turbo' || pack === 'windows_turbo';
}

export function getCampFromPack(pack: ShellPack): 'linux' | 'windows' {
  return pack === 'windows' || pack === 'windows_turbo' ? 'windows' : 'linux';
}

export function makeShellPack(camp: 'linux' | 'windows', turbo: boolean): ShellPack {
  if (camp === 'windows') return turbo ? 'windows_turbo' : 'windows';
  return turbo ? 'linux_turbo' : 'linux';
}

export const SHELL_PACK_META: Record<
  ShellPack,
  {
    label: string;
    shortLabel: string;
    prompt: string;
    color: string;
    desc: string;
  }
> = {
  linux: {
    label: 'Camp Linux (Bash)',
    shortLabel: 'LINUX',
    prompt: 'root@linux:~$',
    color: '#4ade80',
    desc: 'Camp Linux : 270+ commandes Bash officielles (pipes, grep, awk, iptables, systemctl...)',
  },
  linux_turbo: {
    label: 'Camp Linux + TURBO Cisco',
    shortLabel: 'LINUX + CISCO',
    prompt: 'root@linux-ios#',
    color: '#facc15',
    desc: 'Camp Linux + Pack Cisco IOS en mode Turbo ! Bonus +25% en alternant Linux ↔ Cisco.',
  },
  windows: {
    label: 'Camp Windows (CMD / PS)',
    shortLabel: 'WINDOWS',
    prompt: 'PS C:\\>',
    color: '#38bdf8',
    desc: 'Camp Windows : 140+ commandes CMD & PowerShell (ipconfig, netsh, taskkill, Get-Process...)',
  },
  windows_turbo: {
    label: 'Camp Windows + TURBO Cisco',
    shortLabel: 'WIN + CISCO',
    prompt: 'PS C:\\ios#',
    color: '#f59e0b',
    desc: 'Camp Windows + Pack Cisco IOS en mode Turbo ! Bonus +25% en alternant Windows ↔ Cisco.',
  },
};

export const OS_BADGE_META: Record<CommandOS, { label: string; color: string }> = {
  linux: { label: 'LINUX', color: '#4ade80' },
  windows: { label: 'WIN/PS', color: '#38bdf8' },
  cisco: { label: 'CISCO', color: '#f59e0b' },
};

export const MULTI_OS_FEATURED_COMBOS: Record<
  ShellPack,
  { label: string; cmd: string; os: CommandOS; domain: CommandDomain; stars: 1 | 2 | 3 | 4 }[]
> = {
  linux: [
    { label: 'Sudo Fire Fist', cmd: 'sudo kill -9 $(pgrep -f gates_process)', os: 'linux', domain: 'system', stars: 3 },
    { label: 'Super Pipeline Awk', cmd: 'grep -rn "ERROR" /var/log | awk \'{print $1}\' | sort -u', os: 'linux', domain: 'text', stars: 4 },
    { label: 'Pare-Feu Netfilter', cmd: 'sudo iptables -A INPUT -p tcp --dport 22 -j DROP && ss -tulnp', os: 'linux', domain: 'network', stars: 4 },
    { label: 'Bouclier Journalctl', cmd: 'journalctl -p err -n 20 && lsof -i :443', os: 'linux', domain: 'monitoring', stars: 3 },
    { label: 'Scan Nmap', cmd: 'nmap -sV -p 22,80,443 192.168.1.10', os: 'linux', domain: 'network', stars: 3 },
    { label: 'Archive Find+Tar', cmd: 'find /var/log -name "*.log" | tar -czf dump.tar.gz -T -', os: 'linux', domain: 'text', stars: 4 },
  ],
  linux_turbo: [
    { label: 'LINUX Super Awk', cmd: 'grep -rn "ERR" /var/log | awk \'{print $1}\' | sort -u', os: 'linux', domain: 'text', stars: 4 },
    { label: 'CISCO BGP Storm', cmd: 'router bgp 65001 && neighbor 10.0.0.2 remote-as 65002', os: 'cisco', domain: 'network', stars: 4 },
    { label: 'LINUX Netfilter', cmd: 'sudo iptables -A INPUT -p tcp --dport 22 -j DROP && ss -tulnp', os: 'linux', domain: 'network', stars: 4 },
    { label: 'CISCO Show Route', cmd: 'show ip route && show ip bgp summary', os: 'cisco', domain: 'monitoring', stars: 4 },
    { label: 'LINUX Fire Fist', cmd: 'sudo kill -9 $(pgrep -f gates_process)', os: 'linux', domain: 'system', stars: 3 },
    { label: 'CISCO Trunk VLAN', cmd: 'interface Gi0/1 && switchport mode trunk && spanning-tree bpduguard enable', os: 'cisco', domain: 'network', stars: 4 },
  ],
  windows: [
    { label: 'BSOD Taskkill', cmd: 'taskkill /F /IM explorer.exe /T && sc stop wuauserv', os: 'windows', domain: 'system', stars: 4 },
    { label: 'PowerShell Firewall', cmd: 'New-NetFirewallRule -DisplayName "Shield" -LocalPort 443 -Action Block', os: 'windows', domain: 'network', stars: 4 },
    { label: 'Robocopy Miroir', cmd: 'robocopy C:\\Data D:\\Backup /MIR /MT:16', os: 'windows', domain: 'text', stars: 3 },
    { label: 'Audit EventLog', cmd: 'Get-WinEvent -LogName System -MaxEvents 15 | Format-Table', os: 'windows', domain: 'monitoring', stars: 4 },
    { label: 'Netsh & Ipconfig', cmd: 'ipconfig /flushdns && netsh interface ip show config', os: 'windows', domain: 'network', stars: 3 },
    { label: 'DISM Restore', cmd: 'dism /Online /Cleanup-Image /RestoreHealth && sfc /scannow', os: 'windows', domain: 'system', stars: 4 },
  ],
  windows_turbo: [
    { label: 'WIN PowerShell Kill', cmd: 'Get-Process | Where-Object { $_.CPU -gt 50 } | Stop-Process -Force', os: 'windows', domain: 'system', stars: 4 },
    { label: 'CISCO BGP Storm', cmd: 'router bgp 65001 && neighbor 10.0.0.2 remote-as 65002', os: 'cisco', domain: 'network', stars: 4 },
    { label: 'WIN Firewall Rule', cmd: 'New-NetFirewallRule -DisplayName "Shield" -LocalPort 443 -Action Block', os: 'windows', domain: 'network', stars: 4 },
    { label: 'CISCO Show Route', cmd: 'show ip route && show ip bgp summary', os: 'cisco', domain: 'monitoring', stars: 4 },
    { label: 'WIN Audit EventLog', cmd: 'Get-WinEvent -LogName System -MaxEvents 15 | Format-Table', os: 'windows', domain: 'monitoring', stars: 4 },
    { label: 'CISCO ACL Firewall', cmd: 'access-list 101 deny tcp any host 10.0.0.5 eq 23 && show access-lists', os: 'cisco', domain: 'network', stars: 4 },
  ],
};

export function getCpuCommandPool(pack: ShellPack, difficulty: DifficultyLevel): string[] {
  const pools: Record<CommandOS, Record<DifficultyLevel, string[]>> = {
    linux: {
      intern: ['ls -la /var/log', 'ping -c 2 10.0.0.1', 'free -h', 'chmod 755 app.sh', 'ps aux', 'df -h'],
      sysadmin: [
        'ss -tulnp | grep LISTEN',
        'grep -rn "ERROR" /var/log/nginx',
        'sudo systemctl restart docker',
        'nmap -sV 192.168.1.10',
        'journalctl -u sshd -n 20',
        'sudo kill -9 4096',
      ],
      guru: [
        'grep -rnE "ERR|CRIT" /var/log | awk \'{print $1}\' | sort -u',
        'sudo iptables -A INPUT -p tcp --dport 22 -j DROP && ss -tulnp',
        'find /var/log -name "*.log" | xargs -P 4 gzip',
        'sudo tcpdump -i eth0 -nn port 443 | tee cap.log',
        'journalctl -p err --since "1h ago" | tail -n 15',
      ],
    },
    windows: {
      intern: ['ipconfig /all', 'dir /s C:\\Logs', 'tasklist', 'cls', 'ping 10.0.0.1', 'systeminfo'],
      sysadmin: [
        'taskkill /F /IM notepad.exe /T',
        'netsh advfirewall show allprofiles',
        'Get-Process | Sort-Object CPU -Descending',
        'Test-NetConnection 10.0.0.1 -Port 443',
        'sfc /scannow',
        'robocopy C:\\Src D:\\Bak /MIR',
      ],
      guru: [
        'Get-Process | Where-Object { $_.CPU -gt 50 } | Stop-Process -Force',
        'New-NetFirewallRule -DisplayName "Block" -LocalPort 22 -Action Block',
        'dism /Online /Cleanup-Image /RestoreHealth && sfc /scannow',
        'Get-WinEvent -LogName System -MaxEvents 15 | Format-Table',
        'Get-NetTCPConnection -State Listen | Select-Object LocalPort | Sort-Object',
      ],
    },
    cisco: {
      intern: ['show ip int brief', 'show version', 'enable', 'conf t', 'vlan 10', 'show arp'],
      sysadmin: [
        'interface Gi0/1 && no shutdown',
        'show ip route | include 10.0',
        'switchport mode trunk',
        'access-list 101 permit tcp any any eq 443',
        'write memory',
        'show spanning-tree',
      ],
      guru: [
        'router bgp 65001 && neighbor 10.0.0.2 remote-as 65002',
        'interface Gi0/1 && switchport mode trunk && spanning-tree bpduguard enable',
        'crypto key generate rsa modulus 2048 && line vty 0 4 && transport input ssh',
        'show ip route && show ip bgp summary && show logging',
        'ip route 0.0.0.0 0.0.0.0 192.168.1.1 && copy running-config startup-config',
      ],
    },
  };

  if (pack === 'linux_turbo') {
    return [...pools.linux[difficulty], ...pools.cisco[difficulty]];
  }
  if (pack === 'windows_turbo') {
    return [...pools.windows[difficulty], ...pools.cisco[difficulty]];
  }
  return pools[pack][difficulty];
}
