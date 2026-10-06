# Extra CA certificates (optional)

If your network or antivirus inspects HTTPS traffic (Avast/AVG Web Shield, corporate proxies, Zscaler…),
containers will not trust it and `npm ci`, `pip install` and the exchange API calls will fail with
`CERTIFICATE_VERIFY_FAILED`.

Drop the inspecting root certificate here as a PEM file with a `.crt` extension (e.g. `avast-root.crt`)
and rebuild. Every `*.crt` in this folder is trusted at build time and at runtime. These files are gitignored.

Windows (PowerShell) - export a root by name:

```powershell
$c = Get-ChildItem Cert:\LocalMachine\Root | ? Subject -match 'Avast' | Select -First 1
"-----BEGIN CERTIFICATE-----`n" + [Convert]::ToBase64String($c.RawData,'InsertLineBreaks') + "`n-----END CERTIFICATE-----" |
  Set-Content -Encoding ascii certs\my-root.crt
```
