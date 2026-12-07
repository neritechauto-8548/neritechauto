# HML

O profile Spring é `hml`. O arquivo `environments/hml/.env` está sem banco, segredos e credenciais de integrações; ele não inicia automaticamente e não pode usar o Supabase DEV.

Antes de preparar HML, provisionar banco próprio, Stripe de teste separado, SMTP de homologação, segredos JWT/MFA/identidade e origens/CORS exclusivos. Validar o isolamento antes de qualquer teste. Os scripts locais de DEV recusam este profile.
