# Netuno Portfolio

Site de portfolio com formulario de contato e painel local para ler as mensagens recebidas.

## Como rodar

No PowerShell:

```powershell
.\start-site.ps1
```

Se voce tiver `npm` instalado, tambem pode usar:

```bash
npm start
```

Depois acesse:

- Site: http://127.0.0.1:3000
- Admin: http://127.0.0.1:3000/admin.html

Login padrao do admin local:

- Usuario: `admin`
- Senha: `admin123`

Para trocar o login, rode com variaveis de ambiente antes de iniciar:

```bash
ADMIN_USER=seu_usuario ADMIN_PASSWORD=sua_senha npm start
```

```powershell
$env:ADMIN_USER="seu_usuario"
$env:ADMIN_PASSWORD="sua_senha"
.\start-site.ps1
```
