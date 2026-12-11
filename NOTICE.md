# Sources and licences

The MIT licence in LICENSE covers the code only, not the content below.

## Questions and images

Bundesamt für Migration und Flüchtlinge (BAMF), "Gesamtfragenkatalog zum Test
'Leben in Deutschland' und zum 'Einbürgerungstest'", Stand 07.05.2025:
https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf

Text and images are extracted by tools/extract_catalog.py. It is commonly treated as an
official work under § 5 (2) UrhG, which requires naming the source and not altering the
content. This has not been settled by a court. Photo credits appear in the question text.

This project is unofficial and not affiliated with or endorsed by BAMF.

## Answer key (data/answer-key.json)

The official catalogue has no answer key. The key comes from the lebenindeutschland
project (https://github.com/leben-in-deutschland), by way of
https://github.com/youssefeghaly/einbuergerungstest, under this licence:

```
MIT License

Copyright (c) 2026 lebenindeutschland

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Explanations (public/data/explanations.*.json)

Not part of the official catalogue and not reviewed by BAMF. Taken from
https://github.com/kailashbuki/einbuergerungstest (`src/data/help/`), matched to the official
question numbers by tools/import_explanations.py. That repository does not say how the texts
were written, and its notice does not list them separately from its MIT licence:

```
MIT License

Copyright (c) 2026 Kailashbuki (https://github.com/kailashbuki)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Design system (public/styles.css)

Colours, spacing, radii, shadows and component patterns are adapted from the Google design
system in https://github.com/sscargal/ClaudeDesignSystems. This project is not affiliated
with Google. Licence of that repository:

```
MIT License

Copyright (c) 2026 Steve Scargall

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Icons (public/js/icons.js)

From https://github.com/framework7io/framework7-icons. These are not Apple's SF Symbols, whose licence
does not allow use here.

```
The MIT License (MIT)

Copyright (c) 2016 Vladimir Kharlampidi

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

## App icon (public/icons/)

Pretzel icon: [Germany icons created by MEDZ - Flaticon](https://www.flaticon.com/free-icons/germany),
used with attribution under Flaticon's licence. It is **not** covered by this project's MIT
licence. If you fork this project, use your own icon or get it from Flaticon yourself.

## State flags (public/flags/)

Flags of the German federal states from Wikimedia Commons, each marked public domain there,
rendered as small images. Official emblems shown on some flags remain subject to the rules
on their use; they appear here only to identify each state, and imply no official status.
