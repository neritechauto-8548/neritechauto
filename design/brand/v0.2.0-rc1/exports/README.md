# Exportações reproduzíveis

O ZIP completo foi entregue na conversa (300 arquivos). O Git guarda fontes SVG, tokens, orientação de reprodução e QA, não duplica derivados binários.

PNG: renderizar os SVGs de logos em 320/640/1280/2560 px de largura; símbolos 64/128/256/512/1024 px. WebP lossless e JPEG com fundo branco (grafite para marca branca) a partir dos PNGs 640/1280 e símbolo 512. PDF/EPS a partir de SVG, em RGB. Favicon ICO 16/32/48 gerado a partir de PNG de app icon; ícones any/maskable 192 e 512, Apple Touch 180. Usar CairoSVG/Pillow e conferir no destino. Papel timbrado A4 e capa social: renderizar a partir dos respectivos SVGs. A assinatura usa logo-assinatura.png (horizontal positiva 320 px), substituir campos e hospedar o arquivo em URL HTTPS autorizada antes de uso real.
