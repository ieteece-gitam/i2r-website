/* Made by build.js from google/Code.gs. Used only for the demo. */
function makeBackend(G) { return (function (SpreadsheetApp, DriveApp, MailApp, CacheService, PropertiesService, LockService, Utilities, ContentService, ScriptApp, Session, UrlFetchApp) {
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

/**
 * iSquareR 2K27 – website backend (Google Apps Script)
 * Data lives in one Google Sheet, files in one Drive folder, mail goes from this Google account.
 *
 * FIRST TIME: choose "setup" in the toolbar above and press Run.
 * You should not need to edit this file. Everything on the site is changed from the Admin page.
 */
var TZ = 'Asia/Kolkata';
var MAX_ADMINS = 2;
var MAIL_RESERVE = 60;        // emails kept free every day for staff login codes
var SESSION_HOURS = 12;
var GITHUB_REPO = 'ieteece-gitam/i2r-website';   // where the fast public copy of the site content is kept
var VERSION = '6';
var SITE_LINK = 'https://ieteece-gitam.github.io/i2r-website/';   // used in emails until the website link is saved
var CHAPTER = 'IETE Student Chapter, Department of EECE, GITAM School of Core Engineering, GITAM (Deemed to be University), Visakhapatnam';
var ADDRESS = 'Gandhi Nagar, Rushikonda, Visakhapatnam, Andhra Pradesh 530045';

var TABLES = {
  Settings: ['key', 'value'],
  Events: ['id', 'code', 'name', 'short', 'description', 'rules', 'date', 'time', 'venue', 'poster', 'fee', 'feePer',
    'mode', 'minTeam', 'maxTeam', 'seats', 'status', 'questions', 'whatsapp', 'order', 'closeAt'],
  Registrations: ['regId', 'reqId', 'key', 'eventId', 'created', 'type', 'teamName', 'leaderName', 'leaderEmail', 'phone',
    'people', 'amount', 'status', 'utr', 'shot', 'submittedAt', 'decidedAt', 'decidedBy', 'receiptNo', 'note', 'answers', 'orderId', 'payId'],
  Entries: ['entryId', 'regId', 'eventId', 'serial', 'ticket', 'name', 'email', 'phone', 'college', 'roll',
    'verifiedAt', 'verifiedBy', 'method', 'certId', 'certFile', 'certAt', 'idCard', 'photo'],
  People: ['email', 'token', 'created'],
  Sponsors: ['id', 'name', 'tier', 'logo', 'link', 'order', 'status'],
  Staff: ['email', 'name', 'role', 'events', 'added', 'perms'],
  Feedback: ['id', 'time', 'who', 'eventId', 'stars', 'comment'],
  Files: ['id', 'name', 'access', 'mime', 'link', 'created'],
  Outbox: ['id', 'created', 'to', 'subject', 'type', 'payload', 'status', 'tries', 'error', 'sentAt', 'batch', 'after'],
  Messages: ['id', 'created', 'who', 'audience', 'subject', 'payload', 'after', 'total', 'status'],
  Log: ['time', 'who', 'action', 'target', 'detail', 'id', 'name', 'area', 'changes', 'undo']
};
// What a limited admin can be allowed to do. A full admin (role "admin") can do everything.
var PERMS = ['people', 'payments', 'events', 'gate', 'certs', 'sponsors', 'content', 'message', 'leads', 'history'];
// Settings that only a full admin may touch, whatever else a person is allowed to do.
var OWNER_SETTINGS = ['siteOpen', 'closedNote', 'registrationOpen', 'upiId', 'upiName', 'upiQr', 'payMode', 'checkTime', 'confirmHours', 'holdMinutes', 'siteUrl', 'needId', 'remindDay'];

/* ---------- actions: who may call what ---------- */
var ACTIONS = {
  // everyone
  content: { fn: content_ },
  putFile: { fn: putFile_, pub: true },
  seats: { fn: seats_, pub: true },
  payOrder: { fn: payOrder_, pub: true },
  payDone: { fn: payDone_, pub: true },
  payCheck: { fn: payCheck_, pub: true },
  register: { fn: register_, lock: true, pub: true },
  payInfo: { fn: payInfo_, pub: true },
  submitPayment: { fn: submitPayment_, lock: true, pub: true },
  resend: { fn: resend_, lock: true, pub: true },
  pass: { fn: pass_, pub: true },
  feedback: { fn: feedback_, lock: true, pub: true },
  certCheck: { fn: certCheck_, pub: true },
  file: { fn: publicFile_, pub: true },
  loginStart: { fn: loginStart_ },
  loginVerify: { fn: loginVerify_ },
  // leads and admins
  me: { fn: me_, role: 'lead' },
  logout: { fn: logout_, role: 'lead' },
  gateList: { fn: gateList_, role: 'lead' },
  verifyEntry: { fn: verifyEntry_, role: 'lead', lock: true },
  entryInfo: { fn: entryInfo_, role: 'lead' },
  // admins only
  adminData: { fn: adminData_, role: 'admin' },
  saveSettings: { fn: saveSettings_, role: 'admin', lock: true },
  saveEvent: { fn: saveEvent_, role: 'admin', perm: 'events', lock: true },
  saveSponsor: { fn: saveSponsor_, role: 'admin', perm: 'sponsors', lock: true },
  saveStaff: { fn: saveStaff_, role: 'admin', perm: 'leads', lock: true },
  removeStaff: { fn: removeStaff_, role: 'admin', perm: 'leads', lock: true },
  confirmPayments: { fn: confirmPayments_, role: 'admin', perm: 'payments', lock: true },
  decide: { fn: decide_, role: 'admin', perm: 'people payments', lock: true },
  unverify: { fn: unverify_, role: 'admin', perm: 'gate', lock: true },
  paperVerify: { fn: paperVerify_, role: 'admin', perm: 'gate', lock: true },
  editEntry: { fn: editEntry_, role: 'admin', perm: 'people', lock: true },
  setPhoto: { fn: setPhoto_, role: 'admin', perm: 'people', lock: true },
  addParticipant: { fn: addParticipant_, role: 'admin', perm: 'people', lock: true },
  upload: { fn: upload_, role: 'admin', perm: 'content events sponsors certs' },
  privateFile: { fn: privateFile_, role: 'admin', perm: 'people payments' },
  certPrepare: { fn: certPrepare_, role: 'admin', perm: 'certs', lock: true },
  certSend: { fn: certSend_, role: 'admin', perm: 'certs', lock: true },
  retryMail: { fn: retryMail_, role: 'admin', perm: 'message people payments certs', lock: true },
  message: { fn: message_, role: 'admin', perm: 'message', lock: true },
  mailFile: { fn: mailFile_, role: 'admin', perm: 'message' },
  mailPreview: { fn: mailPreview_, role: 'admin', perm: 'message' },
  cancelMessage: { fn: cancelMessage_, role: 'admin', perm: 'message', lock: true },
  publishNow: { fn: function () { return publish_(true); }, role: 'admin' },
  clearTests: { fn: clearTests_, role: 'admin', owner: true, lock: true },
  history: { fn: history_, role: 'admin', perm: 'history' },
  restore: { fn: restore_, role: 'admin', owner: true, lock: true },
  note: { fn: note_, role: 'admin', lock: true },
  deletePhotos: { fn: deletePhotos_, role: 'admin', owner: true }
};

function doGet() {
  return ContentService.createTextOutput('iSquareR backend is running.');
}

function doPost(e) {
  var out; MEMO = {};
  try {
    if (prop_('VERSION') !== VERSION) fail_('The website is being updated. Admin: open Google Apps Script, choose "setup" and press Run.', 'SETUP');
    var req = JSON.parse(e.postData.contents);
    out = { ok: true, data: route_(req) };
    if (req.sync) out.all = adminData_({ have: req.have }, auth_(req.token, 'admin'));   // saves the admin page a second trip
  } catch (err) {
    var known = err && err.user;
    if (!known) console.error(err && err.stack || err);
    out = { ok: false, code: known ? err.code : 'SERVER', error: known ? err.message : 'Something went wrong on our side. Please try again.' };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function route_(req) {
  MEMO = {};
  var a = Object.prototype.hasOwnProperty.call(ACTIONS, req.action) ? ACTIONS[req.action] : null;
  if (!a) fail_('Unknown request.');
  var user = null;
  if (a.role) user = allowed_(req.token, a);
  if (a.pub && settings_().siteOpen !== 'yes' && !isAdmin_(req.token)) fail_('The website is not open yet. Please come back soon.', 'CLOSED');
  if (!a.lock) return a.fn(req.data || {}, user, req);
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) fail_('Many people are registering at this moment. Please try again in a minute.', 'BUSY');
  try {
    MEMO = { locked: true };
    if (a.role) user = allowed_(req.token, a);
    return a.fn(req.data || {}, user, req);
  } finally {
    written_();
    MEMO.locked = false;
    lock.releaseLock();
  }
}

function fail_(msg, code) { var e = new Error(msg); e.user = true; e.code = code || 'INPUT'; throw e; }

/* ---------- sheet tables ---------- */
var MEMO = {};
function prop_(k, v) {
  var p = PropertiesService.getScriptProperties();
  if (v === undefined) { if (!MEMO.props) MEMO.props = p.getProperties(); return k in MEMO.props ? MEMO.props[k] : null; }   // all at once: one trip instead of ten
  if (v === null) p.deleteProperty(k); else p.setProperty(k, String(v));
  if (MEMO.props) { if (v === null) delete MEMO.props[k]; else MEMO.props[k] = String(v); }
}
function book_() { return MEMO.book || (MEMO.book = SpreadsheetApp.openById(prop_('SHEET_ID'))); }
function sh_(name) { if (!MEMO.sh) MEMO.sh = {}; return MEMO.sh[name] || (MEMO.sh[name] = book_().getSheetByName(name)); }
/* Opening the Google Sheet is the slowest thing here. So every table has a version, which changes after each save:
   small tables that rarely change are remembered under their version, and the admin page asks only for tables whose version is new. */
var REMEMBER = ['Settings', 'Events', 'Sponsors', 'Staff', 'Files'];
function ver_(name) {
  var c = CacheService.getScriptCache(), v = c.get('v_' + name);
  if (!v) { v = uid_().slice(0, 10); c.put('v_' + name, v, 21600); }
  return v;
}
function touch_(name, row) {                                  // remembers what this request changed
  if (!MEMO.was) { MEMO.was = {}; MEMO.rows = {}; }
  if (!(name in MEMO.was)) { MEMO.was[name] = ver_(name); MEMO.rows[name] = []; }
  if (!row) MEMO.rows[name] = null; else if (MEMO.rows[name] && MEMO.rows[name].indexOf(row) < 0) MEMO.rows[name].push(row);
  MEMO.open = MEMO.open || {}; MEMO.open[name] = 1;
  if (!MEMO.locked) written_();
}
function written_() {                                         // first the sheet, then the new version: nobody can remember an old copy as new
  SpreadsheetApp.flush();
  for (var k in MEMO.open || {}) CacheService.getScriptCache().put('v_' + k, uid_().slice(0, 10), 21600);
  MEMO.open = {};
}
function table_(name, fresh) {
  if (MEMO[name]) return MEMO[name];
  var small = REMEMBER.indexOf(name) >= 0, c = CacheService.getScriptCache(), key = small ? 't_' + name + '_' + ver_(name) : '', hit = small && !fresh ? c.get(key) : null;
  if (hit) { MEMO[name] = JSON.parse(hit); MEMO[name].old = true; return MEMO[name]; }
  var v = sh_(name).getDataRange().getDisplayValues(), head = v[0];
  var rows = [];
  for (var i = 1; i < v.length; i++) {
    if (!v[i].join('')) continue;
    var o = { _row: i + 1 };
    for (var c2 = 0; c2 < head.length; c2++) o[head[c2]] = v[i][c2].replace(/^'(?=[=+\-@'])/, '');
    rows.push(o);
  }
  MEMO[name] = { head: head, rows: rows, last: v.length };
  if (small) try { c.put(key, JSON.stringify(MEMO[name]), 600); } catch (e) { /* too large to remember: fine */ }
  return MEMO[name];
}
function rows_(name) { return table_(name).rows; }
function find_(name, key, val) {
  var r = rows_(name);
  for (var i = 0; i < r.length; i++) if (r[i][key] === String(val)) return r[i];
  return null;
}
// A leading apostrophe makes Sheets keep the text as text, so nobody can plant a formula.
function cell_(v) { v = v === null || v === undefined ? '' : String(v); return /^[=+\-@']/.test(v) ? "'" + v : v; }
function insert_(name, list) {
  if (!list.length) return;
  var t = MEMO[name], sh = sh_(name), head = t ? t.head : json_(prop_('HEADS'), {})[name];      // adding a line does not need the whole table
  if (!head) { t = table_(name); head = t.head; }
  var start = (t && !t.old ? t.last : sh.getLastRow()) + 1;
  var vals = list.map(function (o) { return head.map(function (h) { return cell_(o[h]); }); });
  var need = start + vals.length - 1 - sh.getMaxRows();       // a new sheet has only 1000 rows
  if (need > 0) sh.insertRowsAfter(sh.getMaxRows(), need + 500);
  sh.getRange(start, 1, vals.length, head.length).setNumberFormat('@').setValues(vals);
  list.forEach(function (o, i) {
    var r = { _row: start + i };
    head.forEach(function (h) { r[h] = o[h] === null || o[h] === undefined ? '' : String(o[h]); });
    if (t) t.rows.push(r);
    touch_(name, r);
  });
  if (t) t.last = start + list.length - 1;
}
function update_(name, row, patch) {
  var t = table_(name);
  if (t.old) {                                                // this came from memory: read the real line before writing over it
    var id = t.head[0], key = row[id]; delete MEMO[name]; t = table_(name, true);
    var at = -1; t.rows.forEach(function (x, i) { if (x[id] === key) at = i; });
    if (at < 0) fail_('This was changed by someone else just now. Please try again.');
    for (var f in t.rows[at]) row[f] = t.rows[at][f];
    t.rows[at] = row;
  }
  for (var k in patch) row[k] = patch[k] === null || patch[k] === undefined ? '' : String(patch[k]);
  sh_(name).getRange(row._row, 1, 1, t.head.length).setNumberFormat('@')
    .setValues([t.head.map(function (h) { return cell_(row[h]); })]);
  touch_(name, row);
}
function clean_(row) { var o = {}; for (var k in row) if (k !== '_row') o[k] = row[k]; return o; }

/* ---------- small helpers ---------- */
function now_() { return new Date().toISOString(); }
function uid_() { return Utilities.getUuid().replace(/-/g, ''); }
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function text_(v, max, label, required) {
  v = String(v === null || v === undefined ? '' : v).replace(/\r/g, '').trim();
  if (required && !v) fail_(label + ' is needed.');
  if (v.length > max) fail_(label + ' is too long (maximum ' + max + ' letters).');
  return v;
}
function email_(v, label) {
  v = String(v || '').trim().toLowerCase();
  if (v.length > 120 || !/^[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/.test(v)) fail_((label || 'Email') + ' is not correct.');
  return v;
}
function phone_(v, label) {
  v = String(v || '').replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
  if (!/^[6-9]\d{9}$/.test(v)) fail_((label || 'Phone number') + ' must be a 10-digit mobile number.');
  return v;
}
function int_(v, min, max, label) {
  var n = Number(v);
  if (String(v).trim() === '' || Math.floor(n) !== n || n < min || n > max) fail_(label + ' must be a whole number from ' + min + ' to ' + max + '.');
  return n;
}
function url_(v, label) {
  v = text_(v, 500, label);
  if (v && !/^https:\/\/[^\s"'<>]+$/.test(v)) fail_(label + ' must start with https://');
  return v;
}
function esc_(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function json_(s, d) { try { return s ? JSON.parse(s) : d; } catch (e) { return d; } }
function mix_(hex, to, k) { return '#' + [1, 3, 5].map(function (i) { var v = parseInt(hex.slice(i, i + 2), 16); return ('0' + Math.round(v + (to - v) * k).toString(16)).slice(-2); }).join(''); }
function limit_(key, max, seconds, msg) {
  var c = CacheService.getScriptCache(), n = Number(c.get('lim_' + key) || 0);
  if (n >= max) fail_(msg || 'Too many tries. Please wait a few minutes.', 'LIMIT');
  c.put('lim_' + key, String(n + 1), seconds);
}
function allowed_(token, a) {
  var user = auth_(token, a.role);
  if (a.owner && user.role !== 'admin') fail_('Only a full admin can do this.', 'ROLE');
  if (a.perm && !can_(user, a.perm)) fail_('You were not given access to this. Ask a full admin.', 'ROLE');
  return user;
}
function can_(user, any) { return user.role === 'admin' || any.split(' ').some(function (p) { return user.role === 'limited' && (user.perms || '').split(',').indexOf(p) >= 0; }); }

/* ---------- history: who did what, from what to what ---------- */
function log_(who, action, target, detail, more) {
  var st = find_('Staff', 'email', who), a = String(action), undo = more && more.undo ? JSON.stringify(more.undo) : '';
  insert_('Log', [{
    time: now_(), who: who, action: a, target: target, detail: detail || '', id: uid_().slice(0, 12), name: st ? st.name : who,
    area: /login|logged/i.test(a) ? 'Logins' : /payment|razorpay/i.test(a) ? 'Payments' : /certificate/i.test(a) ? 'Certificates' : /entry|paper/i.test(a) ? 'Entry' : /event/i.test(a) ? 'Events' : /sponsor/i.test(a) ? 'Sponsors' : /staff/i.test(a) ? 'Staff' : /message/i.test(a) ? 'Messages' : /setting|website|file/i.test(a) ? 'Website' : /download/i.test(a) ? 'Downloads' : 'Registrations',
    changes: more && more.changes && more.changes.length ? JSON.stringify(more.changes.slice(0, 60)).slice(0, 45000) : '', undo: undo.length < 45000 ? undo : ''
  }]);
}
var NAMES = {
  festName: 'Fest name', tagline: 'Tagline', intro: 'Line under the logo', about: 'About the fest', startDate: 'First day', endDate: 'Last day', venue: 'Venue', notice: 'Notice', registrationOpen: 'Registration for all events', siteUrl: 'Website link',
  siteOpen: 'Website open', closedNote: 'Words while closed', colorMain: 'Main colour', colorLight: 'Light colour', colorAccent: 'Highlight colour', upiId: 'UPI ID', upiName: 'UPI name', upiQr: 'UPI QR picture', holdMinutes: 'Seat hold (minutes)', checkTime: 'Payment check time', confirmHours: 'Confirm within (hours)',
  refundPolicy: 'Refund rules', privacy: 'Privacy', contactEmail: 'Contact email', instagram: 'Instagram', facebook: 'Facebook', brochure: 'Student brochure', sponsorBrochure: 'Sponsorship brochure', stats: 'Numbers', schedule: 'Schedule', needId: 'Ask for ID card', people: 'Team', faq: 'Questions', gallery: 'Photos', winners: 'Winners', certs: 'Certificate design', words: 'Page words and pictures', payMode: 'Payment method', remindDay: 'Day-before reminder',
  name: 'Name', short: 'Short line', description: 'About', rules: 'Rules', date: 'Date', time: 'Time', poster: 'Poster', fee: 'Fee', feePer: 'Fee is per', mode: 'Who can join', minTeam: 'Smallest team', maxTeam: 'Largest team', seats: 'Seats', status: 'Status', questions: 'Form questions', whatsapp: 'WhatsApp link', order: 'Position', code: 'Ticket code', closeAt: 'Registration closes', tier: 'Type', logo: 'Logo', link: 'Website', role: 'Role', events: 'Events', perms: 'Access', popup: 'Announcement', sizeTop: 'Size of leaders photos', sizeMid: 'Size of faculty photos', hide: 'Hidden parts of the home page', address: 'Address', footer: 'Name at the bottom', z: 'Photo zoom', x: 'Photo left or right', y: 'Photo up or down', email: 'Email', college: 'College', roll: 'Registration number', phone: 'Phone'
};
function plain_(v, other) {                                   // what a person can read: pictures become words
  v = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);
  if (/^(img|files)\/|^[\w\-]{25,}$/.test(v)) return other ? 'new file' : 'old file';
  return v.length > 400 ? v.slice(0, 400) + '…' : v;
}
function diff_(label, a, b) {
  var x = typeof a === 'string' && /^[\[{]/.test(a) ? json_(a, a) : a, y = typeof b === 'string' && /^[\[{]/.test(b) ? json_(b, b) : b, out = [];
  if (Array.isArray(x) && Array.isArray(y)) {
    var id = function (r) { return String(r.name || r.title || r.q || r.caption || r.label || r.value || r.image || ''); }, line = function (r) { return plain_(Object.keys(r).map(function (k) { return plain_(r[k], true); }).filter(String).join(', ')); };
    var old = {}, now = {}; x.forEach(function (r) { old[id(r)] = r; }); y.forEach(function (r) { now[id(r)] = r; });
    y.forEach(function (r) { var o = old[id(r)]; if (!o) out.push({ f: label + ': added', a: '', b: line(r) }); else for (var k in Object.assign({}, o, r)) if (JSON.stringify(o[k] || '') !== JSON.stringify(r[k] || '')) out.push({ f: label + ': ' + id(r) + ', ' + (NAMES[k] || k).toLowerCase(), a: plain_(o[k]), b: plain_(r[k], true) }); });
    x.forEach(function (r) { if (!now[id(r)]) out.push({ f: label + ': removed', a: line(r), b: '' }); });
    if (!out.length && JSON.stringify(x) !== JSON.stringify(y)) out.push({ f: label, a: '', b: 'order changed' });
    return out;
  }
  if (x && y && typeof x === 'object' && typeof y === 'object') { for (var k in Object.assign({}, x, y)) if (JSON.stringify(x[k] || '') !== JSON.stringify(y[k] || '')) out.push({ f: label + ': ' + (NAMES[k] || k.replace(/^img/, 'picture ').replace(/([A-Z])/g, ' $1').toLowerCase()), a: plain_(x[k]) || 'original', b: plain_(y[k], true) || 'original' }); return out; }
  return String(a || '') === String(b || '') ? [] : [{ f: label, a: plain_(a), b: plain_(b, true) }];
}
function diffRow_(old, now, keys) { return keys.reduce(function (l, k) { return l.concat(diff_(NAMES[k] || k, old ? old[k] : '', now[k])); }, []); }
function history_(d) {
  var q = String(d.q || '').toLowerCase(), from = String(d.day || ''), list = rows_('Log'), out = [], who = {};
  for (var i = list.length - 1; i >= 0; i--) {
    var l = list[i], n = l.name || l.who; who[l.who] = n;
    if (out.length >= Number(d.max || 150)) continue;
    if (d.who && l.who !== d.who) continue;
    if (d.area ? l.area !== d.area : l.area === 'Logins' || l.action === 'Entry verified') continue;   // the busy ones only when asked for
    if (from && Utilities.formatDate(new Date(l.time), TZ, 'yyyy-MM-dd') !== from) continue;
    if (q && [l.action, l.target, l.detail, l.changes, n].join(' ').toLowerCase().indexOf(q) < 0) continue;
    out.push({ id: l.id, time: l.time, who: l.who, name: n, action: l.action, target: l.target, detail: l.detail, area: l.area, changes: json_(l.changes, []), undo: !!l.undo });
  }
  return { rows: out, people: Object.keys(who).map(function (w) { return [w, who[w]]; }) };
}
function restore_(d, user) {                                  // puts the old value back, and that is written in the history too
  var l = d.id ? find_('Log', 'id', d.id) : null, u = l ? json_(l.undo, null) : null;
  if (!u) fail_('This change cannot be put back from here.');
  MEMO.why = 'Put back a change by ' + (l.name || l.who);
  if (u.kind === 'setting') saveSettings_({ settings: u.values }, user);
  else if (u.kind === 'event') { var e = u.row; e.questions = json_(e.questions, []); e.id = u.id; saveEvent_({ event: e }, user); }
  else if (u.kind === 'sponsor') { u.row.id = u.id; saveSponsor_({ sponsor: u.row }, user); }
  return {};
}
function note_(d, user) { log_(user.email, 'Downloaded ' + text_(d.what, 80, 'File', true), text_(d.target, 80, 'Target'), ''); return {}; }
function tellOwners_(title, text) { admins_().forEach(function (a) { mail_(a, title, 'note', { title: title, text: text }); }); }
function digest_(today) {                                     // every evening: what was changed today, so nothing stays unnoticed
  var by = {}, n = 0;
  rows_('Log').forEach(function (l) {
    if (Utilities.formatDate(new Date(l.time), TZ, 'yyyy-MM-dd') !== today || l.area === 'Logins' || l.area === 'Entry' || l.action === 'File uploaded' || l.who === 'Razorpay') return;
    var c = json_(l.changes, []), name = l.name || l.who; n++;
    (by[name] = by[name] || []).push('• ' + Utilities.formatDate(new Date(l.time), TZ, 'HH:mm') + ' ' + l.action + ': ' + l.target + (c.length ? ' (' + c.slice(0, 4).map(function (x) { return x.f + ': "' + String(x.a).slice(0, 60) + '" to "' + String(x.b).slice(0, 60) + '"'; }).join('; ') + (c.length > 4 ? '; and ' + (c.length - 4) + ' more' : '') + ')' : ''));
  });
  if (n) tellOwners_(n + ' changes on the website today', Object.keys(by).map(function (k) { return k + '\n' + by[k].slice(0, 40).join('\n') + (by[k].length > 40 ? '\n• and ' + (by[k].length - 40) + ' more' : ''); }).join('\n\n') + '\n\nSee everything in Admin, History.');
}
function maxNum_(name, key, re) {
  return rows_(name).reduce(function (m, r) { var x = re.exec(r[key]); return x ? Math.max(m, Number(x[1])) : m; }, 0);
}
function pad_(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
function changed_(kind) { CacheService.getScriptCache().remove('content'); prop_(kind === 'seats' ? 'DIRTY_SEATS' : 'DIRTY', Date.now()); }

/* ---------- settings ---------- */
var DEFAULTS = {
  festName: 'iSquareR 2K27', tagline: 'unleash the power within you',
  intro: 'The national-level technical fest of the IETE Student Chapter, GITAM Visakhapatnam.',
  about: 'iSquareR brings students from GITAM and other colleges together to build, compete and learn. It is run by the IETE Student Chapter and the Department of EECE, with projects, robots, research papers, art, workshops and guest lectures over two days.',
  startDate: '', endDate: '', venue: 'GITAM (Deemed to be University), Visakhapatnam', notice: '',
  registrationOpen: 'yes', siteUrl: '',
  siteOpen: 'yes', closedNote: 'The website is opening soon. Watch this space.',
  colorMain: '#5a1033', colorLight: '#fbeed6', colorAccent: '#ff9a62',
  upiId: '', upiName: 'IETE Student Chapter GITAM', upiQr: '',
  holdMinutes: '60', checkTime: '18:00', confirmHours: '24',
  refundPolicy: 'Fees are refunded only if an event is cancelled, or if a payment was made twice. Write to us with your registration number.',
  privacy: 'We use your details only to run iSquareR: registration, entry, certificates and messages about your events. Your college ID card photo is used only to check that the right person is entering. Only the admins and the leads of your event can see it, and we delete ID card photos after the fest. We do not sell your details.',
  contactEmail: 'iete.ece@gitam.in', instagram: 'https://www.instagram.com/iete_gitam', facebook: 'https://www.facebook.com/IETEGU',
  brochure: '', sponsorBrochure: 'files/iSquareR-2K27-sponsorship-brochure.pdf',
  stats: '[{"value":"420","label":"entries in 2K24"},{"value":"120","label":"entries from other colleges"},{"value":"64","label":"teams in Tech Expo"},{"value":"143","label":"workshop seats filled"}]',
  schedule: '[]', contacts: '[]', needId: 'yes', words: '{}', payMode: 'manual', winners: '[]', remindDay: 'no', popup: '{}',
  people: JSON.stringify([
    ['Leadership', 'Prof. P. Bharani Chandra Kumar', 'Chair. Director, GITAM School of Core Engineering'],
    ['Leadership', 'Dr. Amanapu Ch. Sudhir', 'Co-Chair. HoD, Department of EECE'],
    ['Faculty co-ordinators', 'Dr. P. Raju', 'Assistant Professor, EECE'],
    ['Faculty co-ordinators', 'Mr. N.V.S.V. Vijay Kumar', 'Assistant Professor, EECE'],
    ['Faculty co-ordinators', 'Dr. S. Saradha Rani', 'Assistant Professor, EECE'],
    ['Student co-ordinators', 'Anjali Reddy', 'President'], ['Student co-ordinators', 'Dushyanth', 'Vice President'],
    ['Student co-ordinators', 'Dheeraj', 'Secretary'], ['Student co-ordinators', 'Shruthi', 'Joint Secretary'],
    ['Student co-ordinators', 'Rohith', 'Treasurer'], ['Student co-ordinators', 'Shashank', 'Joint Treasurer'],
    ['Student co-ordinators', 'Krishna Murthy', 'Program Co-ordinator']
  ].map(function (p) { return { group: p[0], name: p[1], role: p[2] }; })),
  faq: '[{"q":"Do I need a separate pass for each event?","a":"No. You get one QR pass. It shows every event you registered for, and each event is verified separately at its entry."},{"q":"When is my payment confirmed?","a":"Our team checks payments by hand every day. Your pass is emailed after that."},{"q":"Who gets the certificate?","a":"Everyone who was verified at the event entry. Type your name exactly as you want it printed."},{"q":"Does every team member need an email?","a":"Yes. Every member gets their own QR pass and certificate by email."}]',
  gallery: '[{"image":"img/g2.jpg","caption":"Guest lectures"},{"image":"img/g5.jpg","caption":"Flash mob day"},{"image":"img/g4.jpg","caption":"Felicitation"},{"image":"img/g7.jpg","caption":"Engineers Premier League champions"},{"image":"img/g3.jpg","caption":"Dignitaries on stage"},{"image":"img/g6.jpg","caption":"Flash mob"}]',
  certs: '{}'
};
var PRIVATE_SETTINGS = ['certs'];
function settings_() {
  if (MEMO.set) return MEMO.set;
  var s = {}; for (var k in DEFAULTS) s[k] = DEFAULTS[k];
  rows_('Settings').forEach(function (r) { if (r.key in DEFAULTS) s[r.key] = r.value; });
  return (MEMO.set = s);
}

/* ---------- public site ---------- */
function holds_(r) {
  if (r.status === 'confirmed' || r.status === 'submitted') return true;
  return r.status === 'unpaid' && Date.now() - new Date(r.created).getTime() < Number(settings_().holdMinutes) * 60000;
}
function used_(eventId) {
  return rows_('Registrations').filter(function (r) { return r.eventId === eventId && holds_(r); }).length;
}
// While the site is closed, visitors get only the "opening soon" words. Events and sponsors are not even sent to them.
function content_(d, user, req) {
  var all = fullContent_(), s = all.settings;
  if (s.siteOpen === 'yes') return all;
  if (isAdmin_(req.token)) { all.preview = true; return all; }
  return closedView_(s);
}
function closedView_(s) {
  var o = {};
  ['festName', 'tagline', 'closedNote', 'contactEmail', 'instagram', 'facebook', 'colorMain', 'colorLight', 'colorAccent'].forEach(function (k) { o[k] = s[k]; });
  return { closed: true, settings: o, events: [], sponsors: [], links: {}, canPay: false };
}
function isAdmin_(token) {
  if (!token) return false;
  try { auth_(token, 'admin'); return true; } catch (e) { if (!e.user) throw e; return false; }
}
function fullContent_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('content');
  if (hit) return JSON.parse(hit);
  var s = settings_(), pub = {};
  for (var k in s) if (PRIVATE_SETTINGS.indexOf(k) < 0) pub[k] = s[k];
  var data = {
    settings: pub, online: online_(), canPay: online_() || !!(s.upiId || s.upiQr),
    events: rows_('Events').filter(function (e) { return e.status !== 'hidden'; }).map(function (e) {
      var o = clean_(e); delete o.whatsapp;
      o.left = e.seats ? Math.max(0, Number(e.seats) - used_(e.id)) : null;
      return o;
    }),
    sponsors: rows_('Sponsors').filter(function (x) { return x.status !== 'hidden'; }).map(clean_),
    joined: rows_('Registrations').reduce(function (t, r) { return t + (r.status === 'confirmed' ? Number(r.people) : 0); }, 0),
    links: links_()
  };
  if (data.joined < 30) data.joined = 0;                      // a small number would only look empty
  var str = JSON.stringify(data);
  try { cache.put('content', str, 120); } catch (e) { /* too large to cache: still fine */ }
  return data;
}
function links_() {
  var m = {}; rows_('Files').forEach(function (f) { if (f.access === 'public' && f.link) m[f.id] = f.link; }); return m;
}

function amount_(ev, people) { return Number(ev.fee || 0) * (ev.feePer === 'person' ? people : 1); }

function person_(m, i, byAdmin) {
  var who = byAdmin ? 'Participant ' : 'Member ' + (i + 1) + ': ';
  return {
    name: text_(m.name, 80, who + 'name', true).replace(/\s+/g, ' '),
    email: email_(m.email, who + 'email'),
    phone: m.phone || (i === 0 && !byAdmin) ? phone_(m.phone, who + 'phone number') : '',
    college: text_(m.college, 120, who + 'college', true),
    roll: text_(m.roll, 40, who + 'registration number', !byAdmin),
    idCard: byAdmin ? '' : openToken_(m.idCard, 'id', who + 'college ID card', settings_().needId === 'yes')
  };
}
function team_(ev, members) {
  if (!Array.isArray(members) || !members.length) fail_('Add at least one participant.');
  var n = members.length;
  if (ev.mode === 'solo' && n !== 1) fail_('This event is for single participants only.');
  if (ev.mode === 'team' && n < Number(ev.minTeam)) fail_('A team needs at least ' + ev.minTeam + ' members.');
  if (ev.mode !== 'solo' && n > Number(ev.maxTeam)) fail_('A team can have at most ' + ev.maxTeam + ' members.');
  if (ev.mode === 'both' && n > 1 && n < Number(ev.minTeam)) fail_('A team needs at least ' + ev.minTeam + ' members.');
  var list = members.map(function (m, i) { return person_(m || {}, i, false); }), seen = {};
  list.forEach(function (p) {
    if (seen[p.email]) fail_('Each member needs a different email. ' + p.email + ' is used twice.');
    seen[p.email] = 1;
  });
  return list;
}
function over_(ev) { return !!ev.closeAt && Date.now() > new Date(ev.closeAt + ':00+05:30').getTime(); }
function alreadyIn_(eventId, emails, exceptReg, statuses) {
  var regs = {}; rows_('Registrations').forEach(function (r) { if (r.eventId === eventId) regs[r.regId] = r; });
  var hit = rows_('Entries').filter(function (en) {
    var r = regs[en.regId];
    return r && r.regId !== exceptReg && statuses.indexOf(r.status) >= 0 && emails.indexOf(en.email) >= 0;
  })[0];
  return hit ? hit.email : null;
}

function register_(d) {
  if (d.website) fail_('Could not register.');               // hidden box that only robots fill
  var reqId = text_(d.reqId, 60, 'Request', true);
  var old = find_('Registrations', 'reqId', reqId);
  if (old) return regView_(old, true);                       // same click sent twice
  var s = settings_(), ev = find_('Events', 'id', d.eventId);
  if (!ev || ev.status === 'hidden') fail_('This event was not found.');
  if (s.registrationOpen !== 'yes' || ev.status !== 'open' || over_(ev)) fail_('Registration for this event is not open.');
  var people = team_(ev, d.members), emails = people.map(function (p) { return p.email; });
  var teamName = people.length > 1 ? text_(d.teamName, 60, 'Team name', true) : '';
  var answers = {};
  json_(ev.questions, []).forEach(function (q) {
    var v = text_((d.answers || {})[q.label], 1000, q.label, q.required);
    if (v && q.type === 'choice' && q.options.indexOf(v) < 0) fail_(q.label + ': choose one of the options.');
    if (v && q.type === 'link') v = url_(v, q.label);
    if (v) answers[q.label] = v;
  });
  if (d.agree !== true) fail_('Please tick the box to agree to the rules.');
  limit_('reg_' + people[0].email, 10, 3600, 'Too many registrations from this email. Please try after an hour.');
  var dup = alreadyIn_(ev.id, emails, null, ['confirmed', 'submitted']);
  if (dup) fail_(dup + ' is already registered for ' + ev.name + '.', 'DUP');
  var amount = amount_(ev, people.length);
  if (amount > 0 && !online_() && !s.upiId && !s.upiQr) fail_('Payment is not ready yet. Please try again later.');
  // an older unpaid try by the same person gives its seat back
  rows_('Registrations').forEach(function (r) {
    if (r.eventId === ev.id && r.status === 'unpaid' && r.leaderEmail === people[0].email && r.phone === people[0].phone)
      update_('Registrations', r, { status: 'replaced' });
  });
  if (ev.seats && used_(ev.id) >= Number(ev.seats)) fail_('Sorry, all seats for ' + ev.name + ' are taken.', 'FULL');
  var reg = saveReg_(ev, people, { reqId: reqId, teamName: teamName, answers: answers, amount: amount });
  if (amount === 0) confirm_(reg, 'website', 'Free event');
  changed_('seats');
  return regView_(reg, true);
}
function saveReg_(ev, people, o) {
  var reg = {
    regId: 'IR27-' + pad_(maxNum_('Registrations', 'regId', /-(\d+)$/) + 1, 4), reqId: o.reqId, key: uid_(), eventId: ev.id,
    created: now_(), type: people.length > 1 ? 'team' : 'solo', teamName: o.teamName, leaderName: people[0].name,
    leaderEmail: people[0].email, phone: people[0].phone, people: people.length, amount: o.amount, status: 'unpaid',
    answers: JSON.stringify(o.answers || {})
  };
  insert_('Registrations', [reg]);
  insert_('Entries', people.map(function (p, i) {
    return { entryId: reg.regId + '-' + (i + 1), regId: reg.regId, eventId: ev.id, name: p.name, email: p.email, phone: p.phone, college: p.college, roll: p.roll, idCard: p.idCard, photo: p.photo };
  }));
  return find_('Registrations', 'regId', reg.regId);
}
function regView_(r, withKey) {
  var ev = find_('Events', 'id', r.eventId) || {}, s = settings_();
  return {
    regId: r.regId, key: withKey ? r.key : undefined, event: ev.name, eventId: r.eventId, teamName: r.teamName, name: r.leaderName,
    people: Number(r.people), amount: Number(r.amount), status: r.status, utr: r.utr, note: r.status === 'rejected' ? r.note : '',
    whatsapp: r.status === 'confirmed' ? ev.whatsapp : '',
    online: online_() && r.status !== 'submitted', tried: !!r.orderId, payId: r.payId,
    upi: { id: s.upiId, name: s.upiName, qr: s.upiQr }, checkTime: s.checkTime, confirmHours: s.confirmHours,
    holdUntil: r.status === 'unpaid' ? new Date(new Date(r.created).getTime() + Number(s.holdMinutes) * 60000).toISOString() : ''
  };
}
function ownReg_(d) {
  var r = find_('Registrations', 'regId', String(d.regId || '').toUpperCase());
  if (!r || !d.key || r.key !== d.key) fail_('Registration not found. Please open the link from your email.');
  return r;
}
function payInfo_(d) { return regView_(ownReg_(d), true); }

function submitPayment_(d) {
  var r = ownReg_(d);
  var utr = String(d.utr || '').replace(/\s/g, '');
  if (r.status === 'submitted' && r.utr === utr) return regView_(r, true);
  if (['unpaid', 'rejected'].indexOf(r.status) < 0) fail_('This registration cannot take a payment now (status: ' + r.status + ').');
  if (!/^\d{12}$/.test(utr)) fail_('The UPI transaction ID (UTR) must be 12 digits. You can find it in your UPI app under payment details.');
  limit_('utr_' + r.regId, 8, 3600);
  var same = rows_('Registrations').filter(function (x) { return x.utr === utr && x.regId !== r.regId && x.status !== 'rejected'; })[0];
  if (same) fail_('This transaction ID was already used for another registration. Please check the number, or write to us.', 'UTR_USED');
  var shot = openToken_(d.shot, 'pay', 'The payment screenshot', true);
  // Money may already be paid, so never refuse here. Tell the admin instead.
  var ev = find_('Events', 'id', r.eventId), warn = [];
  if (ev.seats && !holds_(r) && used_(ev.id) >= Number(ev.seats)) warn.push('Seats are full: paid after the hold time');
  var emails = rows_('Entries').filter(function (e) { return e.regId === r.regId; }).map(function (e) { return e.email; });
  var dup = alreadyIn_(ev.id, emails, r.regId, ['confirmed', 'submitted']);
  if (dup) warn.push(dup + ' is also in another registration for this event');
  update_('Registrations', r, { utr: utr, shot: shot, status: 'submitted', submittedAt: now_(), note: warn.join('. ') });
  mail_(r.leaderEmail, 'Payment details received – ' + ev.name + ' (' + r.regId + ')', 'received', { regId: r.regId });
  changed_('seats');
  return regView_(r, true);
}

function resend_(d) {
  var em = email_(d.email);
  limit_('resend_' + em, 3, 3600, 'We already sent it. Please check your inbox and spam folder.');
  var p = find_('People', 'email', em);
  if (p) mail_(em, 'Your iSquareR 2K27 pass', 'pass', { email: em });
  rows_('Registrations').filter(function (r) { return r.leaderEmail === em && (r.status === 'unpaid' || r.status === 'rejected'); })
    .slice(-2).forEach(function (r) { mail_(em, 'Complete your registration ' + r.regId, 'finish', { regId: r.regId }); });
  return {};                                                  // same answer whether or not the email is known
}
function myEntries_(em) {
  var regs = {}; rows_('Registrations').forEach(function (r) { regs[r.regId] = r; });
  return rows_('Entries').filter(function (e) { return e.email === em && regs[e.regId] && ['confirmed', 'submitted'].indexOf(regs[e.regId].status) >= 0; })
    .map(function (e) { return { entry: e, reg: regs[e.regId], event: find_('Events', 'id', e.eventId) || {} }; });
}
function pass_(d) {
  var p = find_('People', 'token', String(d.token || '').toUpperCase());
  if (!p || !d.token) fail_('This pass was not found.');
  var list = myEntries_(p.email);
  return {
    token: p.token, name: list.length ? list[0].entry.name : '', events: list.map(function (x) {
      return {
        id: x.event.id, event: x.event.name, date: x.event.date, time: x.event.time, venue: x.event.venue, ticket: x.entry.ticket, team: x.reg.teamName,
        status: x.reg.status, verified: x.entry.verifiedAt, certId: x.entry.certAt ? x.entry.certId : '', whatsapp: x.reg.status === 'confirmed' ? x.event.whatsapp : ''
      };
    })
  };
}
function feedback_(d) {
  var p = find_('People', 'token', String(d.token || '').toUpperCase()), stars = int_(d.stars, 1, 5, 'Stars');
  var x = p && d.token ? myEntries_(p.email).filter(function (y) { return y.entry.eventId === d.eventId && y.entry.verifiedAt; })[0] : null;
  if (!x) fail_('You can rate an event after you have entered it.');
  var who = sha_(p.token + d.eventId).slice(0, 16), old = find_('Feedback', 'who', who), o = { time: now_(), who: who, eventId: d.eventId, stars: stars, comment: text_(d.comment, 600, 'Comment') };
  if (old) update_('Feedback', old, o); else { o.id = uid_().slice(0, 10); insert_('Feedback', [o]); }
  return {};
}
function certCheck_(d) {
  var e = d.id ? find_('Entries', 'certId', String(d.id).toUpperCase()) : null;
  if (!e || !e.certAt) return { valid: false };
  return { valid: true, name: e.name, event: (find_('Events', 'id', e.eventId) || {}).name, id: e.certId, date: e.certAt };
}

/* ---------- confirming ---------- */
function confirm_(r, who, note) {
  var ev = find_('Events', 'id', r.eventId), entries = rows_('Entries').filter(function (e) { return e.regId === r.regId; });
  var dup = alreadyIn_(r.eventId, entries.map(function (e) { return e.email; }), r.regId, ['confirmed']);
  if (dup) fail_(r.regId + ': ' + dup + ' already has a confirmed place in ' + ev.name + '. Reject or refund this one.');
  var serial = rows_('Entries').reduce(function (m, e) { return e.eventId === r.eventId ? Math.max(m, Number(e.serial || 0)) : m; }, 0);
  entries.forEach(function (e) {
    if (!e.serial) { serial++; update_('Entries', e, { serial: serial, ticket: ev.code + '-' + pad_(serial, 3) }); }
    if (!find_('People', 'email', e.email)) insert_('People', [{ email: e.email, token: uid_().toUpperCase(), created: now_() }]);
  });
  var patch = { status: 'confirmed', decidedAt: now_(), decidedBy: who, note: note || '' };
  if (Number(r.amount) > 0 && !r.receiptNo) patch.receiptNo = 'I2R27/' + pad_(maxNum_('Registrations', 'receiptNo', /\/(\d+)$/) + 1, 4);
  update_('Registrations', r, patch);
  entries.forEach(function (e, i) {
    mail_(e.email, 'You are in: ' + ev.name + ' – ' + settings_().festName, 'pass', { email: e.email, regId: r.regId, receipt: i === 0 && Number(r.amount) > 0 });
  });
}
function confirmPayments_(d, user) {
  var done = [], errors = [];
  (d.regIds || []).slice(0, 60).forEach(function (id) {
    var r = find_('Registrations', 'regId', id);
    try {
      if (!r) fail_(id + ' was not found.');
      if (r.status !== 'submitted') fail_(id + ' is not waiting for confirmation (status: ' + r.status + ').');
      confirm_(r, user.email, d.how === 'statement' ? 'Matched with bank statement' : 'Checked by admin');
      log_(user.email, 'Payment confirmed', id, 'Rs ' + r.amount + ', UTR ' + r.utr);
      done.push(id);
    } catch (e) { if (!e.user) throw e; errors.push(e.message); }
  });
  changed_('seats');
  return { done: done, errors: errors };
}
function decide_(d, user) {
  var r = find_('Registrations', 'regId', d.regId);
  if (!r) fail_('Registration not found.');
  var reason = text_(d.reason, 300, 'Reason', true);
  var allowed = { rejected: ['submitted'], refunded: ['confirmed', 'submitted', 'rejected'], cancelled: ['confirmed', 'unpaid', 'submitted', 'rejected'] }[d.status];
  if (!allowed || allowed.indexOf(r.status) < 0) fail_('This cannot be done while the status is ' + r.status + '.');
  if (!can_(user, d.status === 'cancelled' ? 'people payments' : 'payments')) fail_('Only people with access to Payments can do this.', 'ROLE');
  var was = r.status;
  update_('Registrations', r, { status: d.status, note: reason, decidedAt: now_(), decidedBy: user.email });
  var ev = find_('Events', 'id', r.eventId);
  mail_(r.leaderEmail, ({ rejected: 'Please check your payment details', refunded: 'Refund update', cancelled: 'Registration cancelled' })[d.status] + ' – ' + ev.name + ' (' + r.regId + ')', d.status, { regId: r.regId });
  log_(user.email, 'Registration ' + d.status, r.regId + ' ' + r.leaderName, reason, { changes: [{ f: 'Status', a: was, b: d.status }] });
  changed_('seats');
  return {};
}
function addParticipant_(d, user) {
  var ev = find_('Events', 'id', d.eventId);
  if (!ev) fail_('Choose an event.');
  var p = person_(d, 0, true), amount = int_(d.amount || 0, 0, 100000, 'Amount received');
  var how = text_(d.how, 100, 'How they paid', amount > 0), utr = String(d.utr || '').replace(/\s/g, '');
  if (utr && !/^\d{12}$/.test(utr)) fail_('The UTR must be 12 digits. Leave it empty for cash.');
  if (utr && rows_('Registrations').some(function (x) { return x.utr === utr && x.status !== 'rejected'; })) fail_('This UTR was already used for another registration.');
  p.idCard = openToken_(d.idCard, 'id', 'ID card photo', false); p.photo = openToken_(d.photo, 'id', 'Student photo', false);
  if (ev.seats && used_(ev.id) >= Number(ev.seats) && !d.force) fail_('All seats are taken. Tick "add even if full" to continue.');
  var dup = alreadyIn_(ev.id, [p.email], null, ['confirmed', 'submitted']);
  if (dup) fail_(dup + ' is already registered for ' + ev.name + '.');
  var r = saveReg_(ev, [p], { reqId: uid_(), teamName: text_(d.teamName, 60, 'Team name'), amount: amount });
  if (utr) update_('Registrations', r, { utr: utr });
  confirm_(r, user.email, 'Added by admin. ' + how);
  var en = find_('Entries', 'regId', r.regId);
  if (d.enter) { update_('Entries', en, { verifiedAt: now_(), verifiedBy: user.email, method: 'desk' }); log_(user.email, 'Entry verified', en.entryId, en.ticket + ' ' + en.name + ' (desk)'); }
  log_(user.email, 'Participant added', r.regId, p.name + ', Rs ' + amount + ' ' + how);
  changed_('seats');
  return { regId: r.regId, ticket: en.ticket, serial: en.serial, name: en.name };
}
// A photo added or replaced by an admin: the upload failed, or the person came straight to the desk.
function setPhoto_(d, user) {
  var e = find_('Entries', 'entryId', d.entryId), what = d.what === 'photo' ? 'photo' : 'idCard', o = {};
  if (!e) fail_('Entry not found.');
  o[what] = openToken_(d.ticket, 'id', 'The photo', true);
  update_('Entries', e, o);
  log_(user.email, what === 'photo' ? 'Student photo added' : 'ID card photo added', e.entryId, e.name);
  return {};
}

/* ---------- entry gate ---------- */
function canGate_(user, eventId) {
  if (!can_(user, 'gate') && user.events.split(',').indexOf(eventId) < 0) fail_('This event is not assigned to you.', 'ROLE');
}
function gateList_(d, user) {
  canGate_(user, d.eventId);
  var regs = {}, tokens = {};
  rows_('Registrations').forEach(function (r) { if (r.eventId === d.eventId && r.status === 'confirmed') regs[r.regId] = r; });
  rows_('People').forEach(function (p) { tokens[p.email] = p.token; });
  return rows_('Entries').filter(function (e) { return regs[e.regId]; }).map(function (e) {
    return {
      id: e.entryId, h: sha_(tokens[e.email] || uid_()).slice(0, 24), serial: Number(e.serial), ticket: e.ticket, name: e.name, college: e.college,
      team: regs[e.regId].teamName, roll: e.roll, paid: Number(regs[e.regId].amount) > 0, at: e.verifiedAt, by: staffName_(e.verifiedBy)
    };
  });
}
function staffName_(em) { var s = em ? find_('Staff', 'email', em) : null; return s ? s.name : em; }
function verifyEntry_(d, user) {
  var e = find_('Entries', 'entryId', d.entryId);
  if (!e) fail_('Entry not found.');
  canGate_(user, e.eventId);
  if (find_('Registrations', 'regId', e.regId).status !== 'confirmed') fail_('This registration is not confirmed.');
  if (e.verifiedAt) return { already: !(e.verifiedAt === d.at && e.verifiedBy === user.email), at: e.verifiedAt, by: staffName_(e.verifiedBy) };   // same tap sent twice is fine
  var at = now_(), t = d.at ? new Date(d.at).getTime() : NaN;   // saved on the phone while offline
  if (t && t < Date.now() && Date.now() - t < 2 * 86400000) at = new Date(t).toISOString();
  var method = { scan: 'scan', search: 'search', offline: 'offline' }[d.method] || 'scan';
  update_('Entries', e, { verifiedAt: at, verifiedBy: user.email, method: method });
  log_(user.email, 'Entry verified', e.entryId, e.ticket + ' ' + e.name + ' (' + method + ')');
  return { already: false, at: at, by: user.name };
}
function unverify_(d, user) {
  var e = find_('Entries', 'entryId', d.entryId);
  if (!e || !e.verifiedAt) fail_('This entry is not verified.');
  var reason = text_(d.reason, 300, 'Reason', true);
  log_(user.email, 'Entry verification removed', e.entryId, e.ticket + ' ' + e.name + '. Was verified by ' + e.verifiedBy + ' at ' + e.verifiedAt + '. Reason: ' + reason);
  update_('Entries', e, { verifiedAt: '', verifiedBy: '', method: '' });
  return {};
}
function paperVerify_(d, user) {
  var ok = {}, count = 0, already = 0, missing = [], names = [];
  rows_('Registrations').forEach(function (r) { if (r.status === 'confirmed') ok[r.regId] = 1; });
  var by = {}; rows_('Entries').forEach(function (e) { if (e.eventId === d.eventId && ok[e.regId]) by[e.serial] = e; });
  (d.serials || []).slice(0, 500).forEach(function (n) {
    var e = by[String(n)];
    if (!e) { missing.push(n); return; }
    if (e.verifiedAt) { already++; return; }
    if (!d.preview) update_('Entries', e, { verifiedAt: now_(), verifiedBy: user.email, method: 'paper' });
    names.push(e.serial + '. ' + e.name); count++;
  });
  if (!d.preview && count) log_(user.email, 'Paper list entered', d.eventId, 'Serial numbers: ' + d.serials.join(', '));
  return { count: count, already: already, missing: missing, names: names };
}
function editEntry_(d, user) {
  var e = find_('Entries', 'entryId', d.entryId);
  if (!e) fail_('Entry not found.');
  var name = text_(d.name, 80, 'Name', true), em = email_(d.email), college = text_(d.college, 120, 'College', true);
  var roll = text_(d.roll, 40, 'Registration number'), phone = d.phone ? phone_(d.phone) : '';
  var before = clean_(e);
  if (em !== e.email) {
    if (alreadyIn_(e.eventId, [em], null, ['confirmed', 'submitted'])) fail_(em + ' is already registered for this event.');
    if (e.serial && !find_('People', 'email', em)) insert_('People', [{ email: em, token: uid_().toUpperCase(), created: now_() }]);
  }
  var moved = em !== e.email && e.serial;
  update_('Entries', e, { name: name, email: em, college: college, roll: roll, phone: phone });
  if (moved) mail_(em, 'Your iSquareR 2K27 pass', 'pass', { email: em });
  log_(user.email, 'Participant edited', (e.ticket || e.entryId) + ' ' + name, '', { changes: diffRow_(before, e, ['name', 'email', 'college', 'roll', 'phone']) });
  return {};
}

/* ---------- certificates ---------- */
function certEligible_(id) {
  var e = find_('Entries', 'entryId', id);
  if (!e) fail_('Entry not found.');
  if (!e.verifiedAt || find_('Registrations', 'regId', e.regId).status !== 'confirmed') fail_(e.name + ' was not verified at the entry, so no certificate can be sent.');
  return e;
}
function certPrepare_(d) {
  return (d.entryIds || []).slice(0, 1000).map(function (id) {
    var e = certEligible_(id);
    if (!e.certId) update_('Entries', e, { certId: 'C27-' + uid_().slice(0, 8).toUpperCase() });
    return { entryId: e.entryId, certId: e.certId, name: e.name };
  });
}
function certSend_(d, user) {
  if (d.test) {
    var tf = saveFile_(d.pdf, 'test-certificate.pdf', 'private', ['application/pdf'], 5);
    mail_(user.email, 'Test certificate', 'cert', { name: d.name || 'Sample Name', event: d.event, file: tf, test: true });
    return {};
  }
  var ids = [];
  (d.items || []).slice(0, 5).forEach(function (it) {
    var e = certEligible_(it.entryId), ev = find_('Events', 'id', e.eventId);
    if (!e.certId) fail_('Prepare the certificate first.');
    if (e.certAt && !it.again) { ids.push(e.entryId); return; }      // a repeated click never mails twice
    var f = saveFile_(it.pdf, e.certId + '.pdf', 'private', ['application/pdf'], 5);
    update_('Entries', e, { certFile: f, certAt: now_() });
    mail_(e.email, 'Your certificate – ' + ev.name + ', ' + settings_().festName, 'cert', { name: e.name, event: ev.name, file: f, certId: e.certId });
    ids.push(e.entryId);
  });
  log_(user.email, 'Certificates sent', ids.join(', '), '');
  return { done: ids };
}

/* ---------- admin: content ---------- */
function adminData_(d, user) {
  var full = can_(user, 'people payments'), some = full || can_(user, 'gate certs message'), have = d.have || {}, who = '~' + user.role + user.perms, o = { v: {}, patch: {} };
  var regOut = function (r) { var x = clean_(r); delete x.key; delete x.reqId; return full ? x : { regId: x.regId, eventId: x.eventId, status: x.status, amount: x.amount, people: x.people, teamName: x.teamName, created: x.created, submittedAt: x.submittedAt }; };
  // Sends a table only when this browser does not have its newest version. After a save, only the changed lines are sent.
  var part = function (table, fill, line) {
    var v = ver_(table) + who, t = MEMO.was && table in MEMO.was ? MEMO.rows[table] : null; o.v[table] = v;
    if (have[table] === v) return;
    if (line && t && t.length < 300 && have[table] === MEMO.was[table] + who) o.patch[table] = t.map(line); else fill();
  };
  part('Settings', function () { o.settings = settings_(); });
  part('Events', function () { o.events = rows_('Events').map(clean_); });
  part('Sponsors', function () { o.sponsors = rows_('Sponsors').map(clean_); });
  part('Files', function () { o.links = links_(); });
  part('Staff', function () { o.staff = can_(user, 'leads') ? rows_('Staff').map(clean_) : []; });
  part('Feedback', function () { o.feedback = rows_('Feedback').slice(-400).map(function (f) { return { eventId: f.eventId, stars: f.stars, comment: f.comment, time: f.time }; }); });
  part('Registrations', function () {
    o.joined = rows_('Registrations').reduce(function (t, r) { return t + (r.status === 'confirmed' ? Number(r.people) : 0); }, 0);
    o.regs = some ? rows_('Registrations').map(regOut) : [];
  }, full ? regOut : null);
  part('Entries', function () {
    var n = {}, c = 0;
    o.entries = !some ? [] : rows_('Entries').map(function (e) { var x = clean_(e); if (full) return x; if (!can_(user, 'certs')) x.email = n[x.email] = n[x.email] || 'p' + (++c); ['phone', 'idCard', 'photo', 'certFile'].forEach(function (k) { delete x[k]; }); return x; });
  }, full ? clean_ : null);
  part('Outbox', function () {
    var box = rows_('Outbox'), by = {};
    o.mail = !full && !can_(user, 'message certs') ? [] : box.filter(function (m) { return m.status === 'failed' || m.status === 'sending' || (m.status === 'queued' && !m.after); }).map(function (m) { return { id: m.id, to: m.to, subject: m.subject, status: m.status, error: m.error, created: m.created }; });
    o.mailSent = box.filter(function (m) { return m.status === 'sent'; }).length;
    box.forEach(function (m) { if (m.batch) { var b = by[m.batch] = by[m.batch] || {}; b[m.status] = (b[m.status] || 0) + 1; } });
    o.batches = !can_(user, 'message') ? [] : rows_('Messages').slice(-60).reverse().map(function (m) { return { id: m.id, created: m.created, who: m.who, audience: m.audience, subject: m.subject, payload: m.payload, after: m.after, total: m.total, status: m.status, count: by[m.id] || {} }; });
    o.mailLeft = MailApp.getRemainingDailyQuota();
  });
  o.me = user; o.lastTick = prop_('LAST_TICK') || ''; o.lastBackup = prop_('LAST_BACKUP') || '';
  o.online = { keys: !!rzKeys_(), test: /^rzp_test_/.test(prop_('RAZORPAY_KEY_ID') || ''), on: online_(), error: prop_('PAY_ERROR') || '' };
  o.fast = { on: !!prop_('GITHUB_TOKEN'), error: prop_('PUBLISH_ERROR') || '', at: prop_('PUBLISHED_AT') || '', waiting: !!prop_('DIRTY') };
  o.sheetUrl = user.role === 'admin' ? 'https://docs.google.com/spreadsheets/d/' + prop_('SHEET_ID') + '/edit' : '';
  return o;
}
function saveSettings_(d, user) {
  var changes = d.settings || {}, names = [], diffs = [], was = {}, base = d.base || {};
  if (d.words) { changes.words = json_(settings_().words, {}); for (var w in d.words) if (d.words[w] === '') delete changes.words[w]; else changes.words[w] = text_(d.words[w], 2000, 'Text'); }
  for (var g in base) if (base[g] !== settings_()[g] && settings_()[g] !== (typeof changes[g] === 'string' ? changes[g].trim() : JSON.stringify(changes[g]))) fail_('Another admin changed this at the same time, so yours was not saved. The page now shows the newest version. Please do your change again.', 'STALE');
  for (var k in changes) {
    if (!(k in DEFAULTS)) fail_('Unknown setting: ' + k);
    if (user.role !== 'admin' && (OWNER_SETTINGS.indexOf(k) >= 0 || !can_(user, k === 'certs' ? 'certs' : 'content'))) fail_('You were not given access to change "' + (NAMES[k] || k) + '". Ask a full admin.', 'ROLE');
    var v = typeof changes[k] === 'string' ? changes[k].trim() : JSON.stringify(changes[k]);
    if (v.length > 40000) fail_('This text is too long: ' + k);
    if (k === 'upiId' && v && !/^[\w.\-]{2,}@[A-Za-z0-9.\-]{2,}$/.test(v)) fail_('UPI ID looks wrong. It should look like name@bank.');
    if ((k === 'startDate' || k === 'endDate') && v && !/^\d{4}-\d\d-\d\d$/.test(v)) fail_('Choose a correct date.');
    if (k === 'checkTime' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) fail_('Choose a correct payment check time.');
    if (k === 'holdMinutes') int_(v, 10, 1440, 'Seat hold time');
    if (k === 'confirmHours') int_(v, 1, 72, 'Confirmation hours');
    if (/^color/.test(k) && !/^#[0-9a-f]{6}$/i.test(v)) fail_('Choose a correct colour.');
    if (k === 'payMode' && v === 'razorpay' && !rzKeys_()) fail_('Add the Razorpay keys in Google Apps Script first. The steps are in README.');
    if (k === 'siteOpen' && v !== 'yes' && v !== 'no') fail_('Choose open or closed.');
    if (k === 'popup') { var pop = json_(v, {}); if (pop.link) url_(pop.link, 'Link of the announcement'); }
    if (k === 'contactEmail') v = email_(v, 'Contact email');
    if (['siteUrl', 'instagram', 'facebook'].indexOf(k) >= 0) v = url_(v, k);
    var row = find_('Settings', 'key', k), before = settings_()[k];
    if (v === before) continue;
    if (row) update_('Settings', row, { value: v }); else insert_('Settings', [{ key: k, value: v }]);
    settings_()[k] = v; was[k] = before; diffs = diffs.concat(diff_(NAMES[k] || k, before, v));
    if (k === 'siteOpen') tellOwners_(v === 'yes' ? 'The website is now open to everyone' : 'The website is now closed', user.name + ' (' + user.email + ') did this just now.');
    names.push(/^(upi|payMode)/.test(k) ? k + ': "' + before + '" -> "' + v + '"' : k);
  }
  if (names.length) log_(user.email, 'Website changed', Object.keys(was).map(function (k) { return NAMES[k] || k; }).join(', '), MEMO.why || '', { changes: diffs, undo: { kind: 'setting', values: was } });
  // Changing where money goes is the most dangerous edit, so both admins hear about it.
  if (names.some(function (n) { return /^(upi|payMode)/.test(n); })) admins_().forEach(function (a) {
    mail_(a, 'Payment details on the website were changed', 'note', { title: 'Payment details changed', text: user.name + ' (' + user.email + ') changed: ' + names.filter(function (n) { return /^(upi|payMode)/.test(n); }).join('; ') + '. If this was not planned, open the Admin page and correct it now.' });
  });
  changed_();
  return {};
}
function saveEvent_(d, user) {
  var e = d.event || {}, old = e.id ? find_('Events', 'id', e.id) : null;
  if (e.id && !old) fail_('Event not found.');
  var qs = (e.questions || []).slice(0, 15).map(function (q) {
    var o = { label: text_(q.label, 150, 'Question', true), type: ['text', 'long', 'choice', 'link'].indexOf(q.type) < 0 ? 'text' : q.type, required: !!q.required, options: [] };
    if (o.type === 'choice') {
      o.options = (q.options || []).map(function (x) { return text_(x, 100, 'Option'); }).filter(String);
      if (o.options.length < 2) fail_('"' + o.label + '" needs at least two options.');
    }
    return o;
  });
  var labels = qs.map(function (q) { return q.label; });
  if (labels.some(function (l, i) { return labels.indexOf(l) !== i; })) fail_('Two questions have the same text.');
  var o = {
    name: text_(e.name, 80, 'Event name', true), short: text_(e.short, 160, 'Short line'), description: text_(e.description, 4000, 'Description'),
    rules: text_(e.rules, 4000, 'Rules'), date: text_(e.date, 10, 'Date'), time: text_(e.time, 40, 'Time'), venue: text_(e.venue, 120, 'Venue'),
    poster: text_(e.poster, 200, 'Poster'), fee: e.fee === '' || e.fee === undefined ? '' : int_(e.fee, 0, 100000, 'Fee'), feePer: e.feePer === 'person' ? 'person' : 'entry',
    mode: ['solo', 'team', 'both'].indexOf(e.mode) < 0 ? 'solo' : e.mode, seats: e.seats === '' || e.seats === undefined ? '' : int_(e.seats, 1, 100000, 'Seats'),
    status: ['open', 'closed', 'soon', 'hidden'].indexOf(e.status) < 0 ? 'soon' : e.status, questions: JSON.stringify(qs), whatsapp: url_(e.whatsapp, 'WhatsApp link'),
    order: e.order === '' || e.order === undefined ? rows_('Events').length + 1 : int_(e.order, 0, 999, 'Order')
  };
  if (o.date && !/^\d{4}-\d\d-\d\d$/.test(o.date)) fail_('Choose a correct date.');
  o.minTeam = o.mode === 'solo' ? 1 : int_(e.minTeam, 2, 30, 'Smallest team');
  o.maxTeam = o.mode === 'solo' ? 1 : int_(e.maxTeam, o.minTeam, 30, 'Largest team');
  if (o.status === 'open' && o.fee === '') fail_('Set the fee before opening registration. Type 0 for a free event.');
  o.code = text_(e.code, 5, 'Ticket code', true).toUpperCase();
  if (!/^[A-Z]{2,5}$/.test(o.code)) fail_('Ticket code must be 2 to 5 letters, like TE.');
  if (rows_('Events').some(function (x) { return x.code === o.code && x !== old; })) fail_('Ticket code ' + o.code + ' is used by another event.');
  if (old && old.code !== o.code && rows_('Entries').some(function (x) { return x.eventId === old.id && x.serial; })) fail_('Tickets were already given, so the ticket code cannot change.');
  o.closeAt = text_(e.closeAt, 16, 'Closing time');
  if (o.closeAt && !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(o.closeAt)) fail_('Choose a correct closing date and time.');
  var was = old ? clean_(old) : null;
  if (old) { update_('Events', old, o); o.id = old.id; }
  else {
    var base = o.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event', id = base, n = 2;
    while (find_('Events', 'id', id)) id = base + '-' + n++;
    o.id = id; insert_('Events', [o]);
  }
  var ch = was ? diffRow_(was, o, ['name', 'code', 'short', 'description', 'rules', 'date', 'time', 'venue', 'poster', 'fee', 'feePer', 'mode', 'minTeam', 'maxTeam', 'seats', 'status', 'questions', 'whatsapp', 'order', 'closeAt']) : [];
  if (!was || ch.length) log_(user.email, was ? 'Event changed' : 'Event added', o.name, MEMO.why || (was ? '' : 'Fee ' + o.fee + ', ' + o.status), { changes: ch, undo: was ? { kind: 'event', id: o.id, row: was } : null });
  changed_();
  return { id: o.id };
}
function saveSponsor_(d, user) {
  var x = d.sponsor || {}, old = x.id ? find_('Sponsors', 'id', x.id) : null;
  if (x.id && !old) fail_('Sponsor not found.');
  var o = {
    name: text_(x.name, 100, 'Sponsor name', true), tier: text_(x.tier, 40, 'Type', true), logo: text_(x.logo, 200, 'Logo'), link: url_(x.link, 'Website'),
    order: x.order === '' || x.order === undefined ? rows_('Sponsors').length + 1 : int_(x.order, 0, 999, 'Order'), status: x.status === 'hidden' ? 'hidden' : 'shown'
  };
  var was = old ? clean_(old) : null;
  if (old) update_('Sponsors', old, o); else { o.id = 's' + uid_().slice(0, 10); insert_('Sponsors', [o]); }
  var ch = was ? diffRow_(was, o, ['name', 'tier', 'logo', 'link', 'order', 'status']) : [];
  if (!was || ch.length) log_(user.email, was ? 'Sponsor changed' : 'Sponsor added', o.name, MEMO.why || (was ? '' : o.tier), { changes: ch, undo: was ? { kind: 'sponsor', id: x.id, row: was } : null });
  changed_();
  return {};
}
function admins_() { return rows_('Staff').filter(function (s) { return s.role === 'admin'; }).map(function (s) { return s.email; }); }
function saveStaff_(d, user) {
  var em = email_(d.email), old = find_('Staff', 'email', em), role = d.role === 'admin' || d.role === 'limited' ? d.role : 'lead', was = old ? clean_(old) : null;
  if (user.role !== 'admin' && (role !== 'lead' || (old && old.role !== 'lead'))) fail_('Only a full admin can add or change admins.', 'ROLE');
  var perms = role === 'limited' ? PERMS.filter(function (p) { return (d.perms || []).indexOf(p) >= 0; }) : [];
  if (role === 'limited' && !perms.length) fail_('Tick at least one thing this admin can do.');
  var ids = (d.events || []).filter(function (id) { return find_('Events', 'id', id); });
  if (role === 'lead' && !ids.length) fail_('Choose at least one event for this lead.');
  if (role === 'admin' && admins_().filter(function (a) { return a !== em; }).length >= MAX_ADMINS) fail_('There can be only ' + MAX_ADMINS + ' admins with full access. Choose "Limited admin" and tick what they may do.');
  if (old && old.role === 'admin' && role !== 'admin' && admins_().length < 2) fail_('This is the only full admin. Add another one first.');
  var o = { email: em, name: text_(d.name, 80, 'Name', true), role: role, events: role === 'lead' ? ids.join(',') : '', perms: perms.join(',') };
  if (old) update_('Staff', old, o); else { o.added = now_(); insert_('Staff', [o]); }
  log_(user.email, was ? 'Staff changed' : 'Staff added', o.name + ' (' + em + ')', was ? '' : role + ' ' + o.events + o.perms, { changes: was ? diffRow_(was, o, ['name', 'role', 'events', 'perms']) : [] });
  if (role !== 'lead' && (!was || was.role !== role || was.perms !== o.perms)) tellOwners_('Admin access changed: ' + o.name, user.name + ' gave ' + o.name + ' (' + em + ') ' + (role === 'admin' ? 'FULL access' : 'limited access to: ' + perms.join(', ')) + ' on the iSquareR website.');
  return {};
}
function removeStaff_(d, user) {
  var s = find_('Staff', 'email', d.email);
  if (!s) fail_('Not found.');
  if (user.role !== 'admin' && s.role !== 'lead') fail_('Only a full admin can remove admins.', 'ROLE');
  if (s.email === user.email) fail_('You cannot remove yourself. Ask the other admin.');
  delete MEMO.Staff;                                          // the real line number, read fresh, never from memory
  var at = table_('Staff', true).rows.filter(function (x) { return x.email === s.email; })[0];
  if (at) { sh_('Staff').deleteRow(at._row); touch_('Staff'); }
  delete MEMO.Staff;
  log_(user.email, 'Staff removed', s.name + ' (' + s.email + ')', s.role);
  if (s.role !== 'lead') tellOwners_('Admin removed: ' + s.name, user.name + ' removed ' + s.name + ' (' + s.email + ').');
  return {};
}

/* ---------- files ---------- */
function folder_(name) {
  var root = DriveApp.getFolderById(prop_('FOLDER_ID')), it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}
function saveFile_(dataUrl, name, access, types, maxMb) {
  dataUrl = String(dataUrl || ''); var cut = dataUrl.indexOf(','), m = /^data:([\w\/+.\-]+)(?:;codecs=[^;,]*)?;base64$/.exec(dataUrl.slice(0, Math.max(0, cut)));
  if (!m || types.indexOf(m[1]) < 0) fail_('This kind of file is not accepted.');
  if ((dataUrl.length - cut) * 0.75 > maxMb * 1048576) fail_('The file is too large. Maximum ' + maxMb + ' MB.');
  var bytes; try { bytes = Utilities.base64Decode(dataUrl.slice(cut + 1)); } catch (e) { fail_('This file could not be read.'); }
  var video = m[1].indexOf('video/') === 0, file = folder_(access === 'mail' ? 'Message files' : access === 'public' ? 'Website files' : name.slice(-4) === '.pdf' ? 'Certificates' : 'Payment screenshots')
    .createFile(Utilities.newBlob(bytes, m[1], name));
  var link = '';
  if (video) {
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); link = 'https://drive.google.com/file/d/' + file.getId() + '/view'; }
    catch (e) { file.setTrashed(true); fail_('This Google account is not allowed to share videos. Put the video on YouTube and paste its link instead.'); }
  } else if (access === 'public' && m[1].indexOf('image/') === 0 && !prop_('GITHUB_TOKEN')) {
    try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); link = 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1400'; }
    catch (e) { link = ''; }                                  // college blocks outside sharing: the site loads it through "file" instead
  }
  var row = { id: file.getId(), name: name, access: access, mime: m[1], link: link, created: now_() };
  if (!lockDo_(function () { insert_('Files', [row]); return true; })) fail_('The website is busy. Please try again in a minute.', 'BUSY');
  return row.id;
}
function upload_(d, user) {                                   // the slow part, saving to Drive, does not hold up anyone else
  var id = saveFile_(d.data, text_(d.name, 120, 'File name', true), 'public', ['image/jpeg', 'image/png', 'application/pdf'], 12);
  lockDo_(function () { log_(user.email, 'File uploaded', d.name, id); });
  return { id: id };
}
function readFile_(f) { return { name: f.name, data: 'data:' + f.mime + ';base64,' + Utilities.base64Encode(DriveApp.getFileById(f.id).getBlob().getBytes()) }; }
function publicFile_(d) {
  var f = find_('Files', 'id', d.id);
  if (!f || f.access !== 'public') fail_('File not found.');
  return readFile_(f);
}
function privateFile_(d) {
  var id = String(d.id || ''), own = id && (find_('Registrations', 'shot', id) || find_('Entries', 'idCard', id) || find_('Entries', 'photo', id));
  if (own) return { name: 'photo.jpg', data: photo_(id) };
  var f = find_('Files', 'id', d.id); if (!f) fail_('File not found.'); return readFile_(f); }

/* ---------- photos sent by students (ID cards, payment screenshots) ----------
   They are saved before the registration, outside the queue, so a slow upload never blocks other people.
   The student gets back a signed ticket, not a file name, so nobody can attach or open another person's photo. */
function sign_(kind, id, at) { return sha_(prop_('SECRET') + '|' + kind + '|' + id + '|' + at + '|' + prop_('SECRET')).slice(0, 32); }
function putFile_(d) {
  var kind = d.kind === 'pay' ? 'pay' : 'id', m = /^data:image\/jpeg;base64,(\/9j\/[A-Za-z0-9+\/=]+)$/.exec(String(d.data || ''));
  if (!m) fail_('This photo could not be read. Please use a JPG or PNG photo.');
  if (m[1].length > 1100000) fail_('The photo is too large. Please take a smaller one.');
  limit_('photos' + Math.floor(Date.now() / 60000), 400, 120, 'Many people are uploading at this moment. Please try again in a minute.');
  var id = folder_(kind === 'pay' ? 'Payment screenshots' : 'ID cards').createFile(Utilities.newBlob(Utilities.base64Decode(m[1]), 'image/jpeg', kind + '-' + now_().slice(0, 19).replace(/:/g, '.') + '.jpg')).getId();
  var at = Date.now();
  return { ticket: [id, at, sign_(kind, id, at)].join('~') };
}
function openToken_(t, kind, label, required) {
  if (!t) { if (required) fail_(label + ' is needed. Please add the photo.', 'PHOTO'); return ''; }
  var p = String(t).split('~');
  if (p.length !== 3 || sign_(kind, p[0], p[1]) !== p[2]) fail_(label + ' was not uploaded correctly. Please add it again.', 'PHOTO');
  if (Date.now() - Number(p[1]) > 86400000) fail_(label + ' was added too long ago. Please add it again.', 'PHOTO');
  return p[0];
}
function photo_(id) {
  var c = CacheService.getScriptCache(), hit = c.get('ph_' + id);
  if (hit) return hit;
  var s;
  try { s = 'data:image/jpeg;base64,' + Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()); } catch (e) { fail_('This photo was deleted.'); }
  try { c.put('ph_' + id, s, 1800); } catch (e) { /* too large to keep: fine */ }
  return s;
}
// Everything the person at the entry needs to check who is standing there.
function entryInfo_(d, user) {
  var e = find_('Entries', 'entryId', d.entryId);
  if (!e) fail_('Entry not found.');
  canGate_(user, e.eventId);
  var r = find_('Registrations', 'regId', e.regId), name = {};
  rows_('Events').forEach(function (x) { name[x.id] = x.name; });
  return {
    name: e.name, roll: e.roll, college: e.college, phone: e.phone || r.phone, regId: r.regId, amount: Number(r.amount), status: r.status, team: r.teamName,
    members: rows_('Entries').filter(function (x) { return x.regId === r.regId; }).map(function (x) { return { name: x.name, at: x.verifiedAt }; }),
    others: myEntries_(e.email).filter(function (x) { return x.entry.entryId !== e.entryId && x.reg.status === 'confirmed'; }).map(function (x) { return name[x.entry.eventId]; }),
    idCard: e.idCard ? photo_(e.idCard) : '', photo: e.photo ? photo_(e.photo) : ''
  };
}
// After the fest: remove the most private things we hold.
function deletePhotos_(d, user) {
  if (d.sure !== 'DELETE') fail_('Type DELETE to continue.');
  var n = 0, stop = Date.now() + 280000, more = false;
  ['ID cards', 'Payment screenshots'].forEach(function (name) {
    if (d.only && d.only !== name) return;
    var it = folder_(name).getFiles();
    while (it.hasNext()) { if (Date.now() > stop) { more = true; return; } var f = it.next(); CacheService.getScriptCache().remove('ph_' + f.getId()); f.setTrashed(true); n++; }
  });
  lockDo_(function () { log_(user.email, 'Student photos deleted', String(n), ''); });
  return { count: n, more: more };
}
function clearTests_(d, user) {
  if (d.sure !== 'DELETE') fail_('Type DELETE to continue.');
  if (settings_().siteOpen === 'yes') fail_('Close the website first. This removes every registration.');
  DriveApp.getFileById(prop_('SHEET_ID')).makeCopy('Before clearing ' + now_().slice(0, 16).replace(':', '.'), folder_('Backups'));
  var n = rows_('Registrations').length;
  ['Registrations', 'Entries', 'People', 'Outbox', 'Messages'].forEach(function (t) {
    var x = table_(t); if (x.last > 1) sh_(t).getRange(2, 1, x.last - 1, x.head.length).clearContent();
    delete MEMO[t]; touch_(t);
  });
  log_(user.email, 'All registrations cleared', String(n), 'A backup copy is in Drive, Backups');
  tellOwners_('All registrations were cleared', user.name + ' (' + user.email + ') cleared ' + n + ' registrations. A backup copy is in Drive, Backups.');
  changed_();
  return { count: n };
}
function sweepPhotos_() {                                     // photos whose registration was never finished
  var used = {}, stop = Date.now() + 120000, old = Date.now() - 2 * 86400000;
  rows_('Registrations').forEach(function (r) { used[r.shot] = 1; }); rows_('Entries').forEach(function (e) { used[e.idCard] = used[e.photo] = 1; });
  ['ID cards', 'Payment screenshots'].forEach(function (name) {
    var it = folder_(name).getFiles();
    while (it.hasNext() && Date.now() < stop) { var f = it.next(); if (!used[f.getId()] && f.getDateCreated().getTime() < old) f.setTrashed(true); }
  });
}
function seats_(d) { var e = fullContent_().events.filter(function (x) { return x.id === d.eventId; })[0]; return e ? { left: e.left, status: over_(e) ? 'closed' : e.status } : { left: 0, status: 'closed' }; }

/* ---------- online payment (Razorpay) ----------
   Used only when an admin turns it on and both keys are saved in Script properties.
   The student's browser is never believed: Google asks Razorpay itself before confirming anyone. */
function rzKeys_() { var a = prop_('RAZORPAY_KEY_ID'), b = prop_('RAZORPAY_KEY_SECRET'); return a && b ? { id: a.trim(), secret: b.trim() } : null; }
function online_() {
  var k = rzKeys_(), s = settings_();
  // With test keys anybody could "pay" without money, so they work only while the website is closed.
  return !!k && s.payMode === 'razorpay' && (!/^rzp_test_/.test(k.id) || s.siteOpen !== 'yes');
}
function rzAsk_(method, path, body) {
  var k = rzKeys_(), o = { method: method, muteHttpExceptions: true, headers: { Authorization: 'Basic ' + Utilities.base64Encode(k.id + ':' + k.secret) } };
  if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
  return { url: 'https://api.razorpay.com/v1' + path, o: o };
}
function rzRead_(r) {
  var code = r.getResponseCode(), j = json_(r.getContentText(), {});
  if (code >= 300) { var why = 'Razorpay said ' + code + ': ' + String((j.error || {}).description || '').slice(0, 200); prop_('PAY_ERROR', why); throw new Error(why); }
  return j;
}
function rz_(method, path, body) { var q = rzAsk_(method, path, body); return rzRead_(UrlFetchApp.fetch(q.url, q.o)); }
function payOrder_(d) {
  var r = ownReg_(d), k = rzKeys_(), paise = Number(r.amount) * 100;
  if (!online_()) fail_('Online payment is not available now. Please open this page again.');
  if (['unpaid', 'rejected'].indexOf(r.status) < 0 || !paise) fail_('This registration cannot take a payment now (status: ' + r.status + ').');
  limit_('order_' + r.regId, 12, 1800);
  var id = r.orderId;
  if (!id) {
    try { id = rz_('post', '/orders', { amount: paise, currency: 'INR', receipt: r.regId, notes: { registration: r.regId, event: r.eventId } }).id; prop_('PAY_ERROR', null); }
    catch (e) { console.error(e.message); fail_('The payment page could not be opened. Please try again in a minute.', 'PAY'); }
    var kept = lockDo_(function () { var x = find_('Registrations', 'regId', r.regId); if (!x.orderId) update_('Registrations', x, { orderId: id }); return x.orderId; });
    if (!kept) fail_('Many people are paying at this moment. Please try again.', 'BUSY');
    id = kept;
  }
  return { keyId: k.id, orderId: id, amount: paise, test: /^rzp_test_/.test(k.id), name: settings_().upiName, event: (find_('Events', 'id', r.eventId) || {}).name, prefill: { name: r.leaderName, email: r.leaderEmail, contact: '+91' + r.phone } };
}
// pays: what Razorpay lists for this order. Returns true when the money is really there.
function settle_(regId, pays) {
  var r = find_('Registrations', 'regId', regId), good = null, paise = Number(r.amount) * 100;
  pays.forEach(function (p) { if (p.order_id === r.orderId && p.amount === paise && p.currency === 'INR' && (p.status === 'captured' || p.status === 'authorized')) good = good && good.status === 'captured' ? good : p; });
  if (!good) return false;
  if (good.status === 'authorized') {                         // approved by the bank but not taken yet
    good = rz_('post', '/payments/' + good.id + '/capture', { amount: paise, currency: 'INR' });
    if (good.status !== 'captured') return false;
  }
  return !!lockDo_(function () {
    var x = find_('Registrations', 'regId', regId), rrn = String((good.acquirer_data || {}).rrn || (good.acquirer_data || {}).upi_transaction_id || '');
    if (x.payId) return true;
    var ev = find_('Events', 'id', x.eventId), full = ev.seats && !holds_(x) && used_(ev.id) >= Number(ev.seats);
    update_('Registrations', x, { payId: good.id, utr: /^\d{12}$/.test(rrn) ? rrn : '', submittedAt: now_() });
    try { confirm_(x, 'Razorpay', full ? 'Paid online after the seats were full' : 'Paid online'); }
    catch (e) {                                                // the money is taken, so a person must decide
      if (!e.user) throw e;
      update_('Registrations', x, { status: 'submitted', note: 'Paid online (' + good.id + '), but: ' + e.message });
    }
    log_('Razorpay', 'Payment received', regId, 'Rs ' + x.amount + ', ' + good.id);
    changed_('seats');
    return true;
  });
}
function payDone_(d) {
  var r = ownReg_(d), pid = String(d.paymentId || '');
  if (!r.orderId || !rzKeys_()) fail_('No online payment was started for this registration.');
  var sig = Utilities.computeHmacSha256Signature(r.orderId + '|' + pid, rzKeys_().secret).map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
  if (!/^pay_\w+$/.test(pid) || sig !== d.signature) fail_('This payment could not be verified.', 'PAY');
  var p;
  try { p = rz_('get', '/payments/' + pid); } catch (e) { console.error(e.message); fail_('Your payment is being checked. Do not pay again. This page will update in a few minutes.', 'WAIT'); }
  if (!settle_(r.regId, [p])) fail_('Your payment is being checked. Do not pay again. This page will update in a few minutes.', 'WAIT');
  MEMO = {};
  return regView_(ownReg_(d), true);
}
function payCheck_(d) {                                        // "I paid but it does not show"
  var r = ownReg_(d);
  limit_('check_' + r.regId, 20, 900);
  if (r.orderId && !r.payId && rzKeys_()) {
    try { settle_(r.regId, rz_('get', '/orders/' + r.orderId + '/payments').items || []); } catch (e) { console.error(e.message); fail_('The payment company did not answer. Please try again in a few minutes.', 'PAY'); }
    MEMO = {}; r = ownReg_(d);
  }
  return regView_(r, true);
}
function sweepOrders_(hours) {                                 // the phone died or the page was closed right after paying
  if (!rzKeys_()) return;
  var list = rows_('Registrations').filter(function (r) { return r.orderId && !r.payId && ['unpaid', 'rejected', 'replaced'].indexOf(r.status) >= 0 && Date.now() - new Date(r.created).getTime() < hours * 3600000; }).slice(-200).map(function (r) { return { id: r.regId, order: r.orderId }; });
  for (var i = 0; i < list.length; i += 20) {
    var part = list.slice(i, i + 20);
    UrlFetchApp.fetchAll(part.map(function (x) { var q = rzAsk_('get', '/orders/' + x.order + '/payments'); q.o.url = q.url; return q.o; })).forEach(function (r, n) {
      try { var pays = rzRead_(r).items || []; if (pays.length) { MEMO = {}; settle_(part[n].id, pays); } } catch (e) { console.error(e.message); }
    });
  }
}

/* ---------- fast public copy ----------
   Visitors read one small file from GitHub instead of asking Google. Google is used only to register, pay and log in. */
function visitorView_() {
  var all = fullContent_();
  return all.settings.siteOpen === 'yes' ? all : closedView_(all.settings);
}
function publish_(now) {
  var token = prop_('GITHUB_TOKEN'), repo = prop_('GITHUB_REPO') || GITHUB_REPO, c = CacheService.getScriptCache();
  if (!token) return { off: true };
  if (c.get('publishing')) return { busy: true };
  c.put('publishing', '1', 300);
  try {
    MEMO = {}; c.remove('content'); prop_('DIRTY', null); prop_('DIRTY_SEATS', null); prop_('LAST_PUBLISH', Date.now());
    var gh = function (method, path, body) {
      var o = { method: method, headers: { Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json' }, muteHttpExceptions: true };
      if (body) { o.contentType = 'application/json'; o.payload = JSON.stringify(body); }
      var r = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + path, o), code = r.getResponseCode(), j = json_(r.getContentText(), {});
      if (code >= 300) throw new Error('GitHub said ' + code + (code === 401 ? ': the token is wrong or has expired' : code === 403 || code === 404 ? ': the token may not change this repository' : ': ' + String(j.message).slice(0, 120)));
      return j;
    };
    var view = JSON.parse(JSON.stringify(visitorView_())), text = JSON.stringify(view), tree = [], sent = {}, links = {};
    rows_('Files').forEach(function (f) {
      if (f.access !== 'public' || text.replace(JSON.stringify(view.links), '').indexOf(f.id) < 0) return;
      links[f.id] = 'data/media/' + f.id + ({ 'image/png': '.png', 'application/pdf': '.pdf' }[f.mime] || '.jpg');
      if (f.link !== links[f.id]) sent[f.id] = f;
    });
    view.links = links; text = JSON.stringify(view);
    var hash = sha_(text);
    if (!now && prop_('LAST_HASH') === hash && !Object.keys(sent).length) { prop_('PUBLISH_ERROR', null); return { same: true }; }
    for (var id in sent) tree.push({ path: links[id], mode: '100644', type: 'blob', sha: gh('post', '/git/blobs', { encoding: 'base64', content: Utilities.base64Encode(DriveApp.getFileById(id).getBlob().getBytes()) }).sha });
    tree.push({ path: 'data/site.json', mode: '100644', type: 'blob', content: text }, { path: '.nojekyll', mode: '100644', type: 'blob', content: '\n' });
    var base = gh('get', '/git/ref/heads/main').object.sha, old = gh('get', '/git/commits/' + base);
    var t = gh('post', '/git/trees', { base_tree: old.tree.sha, tree: tree });
    if (t.sha !== old.tree.sha) prop_('PUBLISHES', JSON.stringify(json_(prop_('PUBLISHES'), []).concat(Date.now()).slice(-12)));
    if (t.sha !== old.tree.sha) gh('patch', '/git/refs/heads/main', { sha: gh('post', '/git/commits', { message: 'Website content updated from the admin page', tree: t.sha, parents: [base] }).sha });
    if (Object.keys(sent).length) lockDo_(function () { for (var k in sent) update_('Files', find_('Files', 'id', k), { link: links[k] }); c.remove('content'); });
    prop_('LAST_HASH', hash); prop_('PUBLISH_ERROR', null); prop_('PUBLISHED_AT', now_());
    return t.sha === old.tree.sha ? { same: true } : { done: true };
  } catch (e) {
    prop_('DIRTY', Date.now()); prop_('PUBLISH_ERROR', String(e.message || e).slice(0, 300));
    if (now) fail_('The public copy was not updated. ' + String(e.message || e).slice(0, 200), 'PUBLISH');
    return { error: true };
  } finally { c.remove('publishing'); }
}

/* ---------- staff login: a one-time code by email, no passwords to steal ---------- */
function loginStart_(d) {
  var em = email_(d.email), c = CacheService.getScriptCache();
  limit_('login_' + em, 5, 900, 'Too many codes asked. Please wait 15 minutes.');
  var s = find_('Staff', 'email', em);
  if (s) {
    var code = pad_(parseInt(sha_(uid_() + uid_()).slice(0, 12), 16) % 1000000, 6);
    c.put('otp_' + em, sha_(em + code), 600); c.remove('otpt_' + em);
    MailApp.sendEmail({ to: em, name: settings_().festName, subject: code + ' is your iSquareR login code', htmlBody: shell_('Login code', '<p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:8px 0">' + code + '</p><p>It works for 10 minutes. Do not share it with anyone, even team members.</p>') });
  }
  return {};                                                  // does not reveal who is staff
}
function loginVerify_(d) {
  var em = email_(d.email), c = CacheService.getScriptCache(), h = c.get('otp_' + em), tries = Number(c.get('otpt_' + em) || 0);
  if (!h || tries >= 5) fail_('The code is wrong or too old. Ask for a new one.');
  if (h !== sha_(em + String(d.code || '').trim())) { c.put('otpt_' + em, String(tries + 1), 900); fail_('The code is wrong or too old. Ask for a new one.'); }
  c.remove('otp_' + em);
  var s = find_('Staff', 'email', em); if (!s) fail_('The code is wrong or too old. Ask for a new one.');
  var token = uid_() + uid_(), all = PropertiesService.getScriptProperties().getProperties();
  for (var k in all) if (k.indexOf('ses_') === 0 && Number(all[k].split('|')[1]) < Date.now()) prop_(k, null);
  prop_('ses_' + sha_(token), em + '|' + (Date.now() + SESSION_HOURS * 3600000));
  lockDo_(function () { log_(em, 'Logged in', s.role, ''); return true; });
  return { token: token, me: { email: s.email, name: s.name, role: s.role, events: s.events, perms: s.perms } };
}
function auth_(token, role) {
  var v = token ? prop_('ses_' + sha_(String(token))) : null, p = v ? v.split('|') : null;
  if (!p || Number(p[1]) < Date.now()) fail_('Please log in again.', 'LOGIN');
  var s = find_('Staff', 'email', p[0]);                      // read every time, so a removed person is out at once
  if (!s) fail_('Please log in again.', 'LOGIN');
  if (role === 'admin' && s.role !== 'admin' && s.role !== 'limited') fail_('Only an admin can do this.', 'ROLE');
  return { email: s.email, name: s.name, role: s.role, events: s.events, perms: s.perms };
}
function me_(d, user) { return { me: user, events: rows_('Events').filter(function (e) { return can_(user, 'gate') || user.events.split(',').indexOf(e.id) >= 0; }).map(function (e) { return { id: e.id, name: e.name, date: e.date, time: e.time, venue: e.venue }; }) }; }
function logout_(d, user, req) { prop_('ses_' + sha_(req.token), null); return {}; }

/* ---------- email ---------- */
function mail_(to, subject, type, payload) {
  insert_('Outbox', [{ id: uid_().slice(0, 16), created: now_(), to: to, subject: subject, type: type, payload: JSON.stringify(payload), status: 'queued', tries: 0 }]);
}
var BLOBS = {};                                               // a photo is read from Drive once, not once for every person
function blob_(id) { return BLOBS[id] || (BLOBS[id] = DriveApp.getFileById(id).getBlob()); }
function letter_(q, name) {                                   // the words, photos, video and button of a message
  var t = esc_(q.text).replace(/\{name\}/g, esc_(name || 'there')).replace(/https:\/\/[^\s<]+/g, function (u) { return '<a href="' + u + '" style="color:' + settings_().colorMain + '">' + u + '</a>'; }).replace(/\n/g, '<br>'), pic = ' width="512" style="display:block;width:100%;max-width:512px;height:auto;border:0;border-radius:10px;margin:0 0 16px"';
  var yt = q.video ? /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|live\/))([\w\-]{11})/.exec(q.video) : null, th = q.thumb ? 'cid:v' : yt ? 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg' : '';
  return (q.images || []).map(function (id, i) { return '<img src="cid:m' + i + '" alt="' + esc_(q.alt || 'Photo') + '"' + pic + '>'; }).join('') + '<p style="margin:0 0 16px">' + t + '</p>' +
    (q.video ? (th ? '<a href="' + esc_(q.video) + '"><img src="' + th + '" alt="Watch the video"' + pic + '></a>' : '') + link_(q.video, 'Watch the video') : '') + (q.link ? link_(q.link, q.label || 'Open') : '') + (q.pdf ? '<p>A file is attached to this email.</p>' : '');
}
function letterIn_(d) {                                       // checks everything an admin typed or uploaded
  var file = function (id, kind, label) { if (!id) return ''; var f = find_('Files', 'id', id); if (!f || f.access !== 'mail' || f.mime.indexOf(kind) < 0) fail_(label + ' was not uploaded correctly. Please add it again.'); return f.id; };
  return { subject: text_(d.subject, 150, 'Subject', true), q: { text: text_(d.body, 5000, 'Message', true), images: (d.images || []).slice(0, 4).map(function (x) { return file(x, 'image/', 'A photo'); }), video: url_(d.video, 'Video link'), thumb: file(d.thumb, 'image/', 'The video picture'), pdf: file(d.pdf, 'pdf', 'The PDF'), link: url_(d.link, 'Button link'), label: text_(d.label, 40, 'Button words') } };
}
function audience_(d, user) {                                 // email -> name
  var to = {}, ok = {}, who = d.who || 'confirmed', all = !d.eventId || d.eventId === '*', pick = {};
  if (who === 'me') { to[user.email] = user.name; return to; }
  if (who === 'staff') { rows_('Staff').forEach(function (s) { to[s.email] = s.name; }); return to; }
  if (who === 'chosen') (d.ids || []).slice(0, 5000).forEach(function (i) { pick[i] = 1; });
  rows_('Registrations').forEach(function (r) { if ((all || r.eventId === d.eventId) && (who === 'unpaid' ? r.status === 'unpaid' || r.status === 'rejected' : who === 'chosen' ? true : r.status === 'confirmed')) ok[r.regId] = 1; });
  rows_('Entries').forEach(function (e) {
    if (who === 'chosen' ? !pick[e.entryId] : !ok[e.regId]) return;
    if ((who === 'entered' && !e.verifiedAt) || (who === 'absent' && e.verifiedAt)) return;
    if (e.email && !to[e.email]) to[e.email] = e.name;
  });
  return to;
}
function message_(d, user) {
  var l = letterIn_(d), to = audience_(d, user), list = Object.keys(to), after = '', test = d.who === 'me';
  if (!list.length) fail_('Nobody matches this choice, so no email was sent.');
  if (d.after) { var t = new Date(d.after + ':00+05:30'); if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(d.after) || isNaN(t.getTime())) fail_('Choose a correct time.'); if (t.getTime() < Date.now() - 60000) fail_('That time has already passed.'); after = t.toISOString(); }
  var ev = d.eventId && d.eventId !== '*' ? find_('Events', 'id', d.eventId) : null, id = uid_().slice(0, 12);
  var words = { confirmed: 'Confirmed people', entered: 'People who entered', absent: 'Confirmed, not entered yet', unpaid: 'Registration not finished', chosen: 'Chosen people', staff: 'Admins and leads', me: 'Test to ' + user.name }[d.who || 'confirmed'];
  insert_('Messages', [{ id: id, created: now_(), who: user.name, audience: words + (ev ? ', ' + ev.name : ''), subject: l.subject, payload: JSON.stringify(l.q), after: after, total: list.length, status: test ? 'test' : after ? 'later' : 'sent' }]);
  insert_('Outbox', list.map(function (em) { return { id: uid_().slice(0, 16), created: now_(), to: em, subject: l.subject, type: 'msg', payload: JSON.stringify({ batch: id, name: to[em] }), status: 'queued', tries: 0, batch: id, after: after }; }));
  if (!test) log_(user.email, after ? 'Message planned' : 'Message sent', words + (ev ? ', ' + ev.name : ''), list.length + ' people: ' + l.subject);
  return { count: list.length, id: id };
}
function cancelMessage_(d, user) {
  var b = find_('Messages', 'id', String(d.id || '')), n = 0; if (!b) fail_('Message not found.');
  rows_('Outbox').forEach(function (m) { if (m.batch === b.id && m.status === 'queued') { update_('Outbox', m, { status: 'skipped' }); n++; } });
  if (!n) fail_('This message has already gone out.');
  update_('Messages', b, { status: 'cancelled' }); log_(user.email, 'Message stopped', b.audience, n + ' emails not sent: ' + b.subject);
  return { count: n };
}
function mailFile_(d, user) {
  var id = saveFile_(d.data, text_(d.name, 120, 'File name', true), 'mail', ['image/jpeg', 'image/png', 'application/pdf', 'video/mp4', 'video/quicktime', 'video/webm'], /^data:video/.test(String(d.data).slice(0, 20)) ? 25 : 8);
  MEMO = {}; return { id: id, link: find_('Files', 'id', id).link };
}
function mailPreview_(d) { var l = letterIn_(d); return { html: shell_(l.subject, letter_(l.q, 'Asha Rao')) }; }
function retryMail_(d, user) {
  var n = 0;
  rows_('Outbox').forEach(function (m) { if (m.status === 'failed' && (!d.id || d.id === m.id)) { update_('Outbox', m, { status: 'queued', tries: 0, error: '' }); n++; } });
  return { count: n };
}
function lockDo_(fn) {
  if (MEMO.locked) return fn();
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return null;
  try { MEMO = { locked: true }; return fn(); } finally { written_(); MEMO.locked = false; lock.releaseLock(); }
}
function sendQueue_(max) {
  if (prop_('MAIL_IDLE') === ver_('Outbox')) return 0;          // nothing is waiting, and nothing was added since
  var left = MailApp.getRemainingDailyQuota() - MAIL_RESERVE, stop = Date.now() + 240000, sent = 0;
  while (sent < max && left > 0 && Date.now() < stop) {
    var batch = lockDo_(function () {
      rows_('Outbox').forEach(function (m) {                  // a run that died half way: ask a person, never mail twice blindly
        if (m.status === 'sending' && Date.now() - new Date(m.sentAt).getTime() > 900000) update_('Outbox', m, { status: 'failed', error: 'Stopped half way. It may have been sent.' });
      });
      if (!rows_('Outbox').some(function (m) { return m.status === 'queued' || m.status === 'sending'; })) { prop_('MAIL_IDLE', ver_('Outbox')); return []; }
      var at = now_();
      return rows_('Outbox').filter(function (m) { return m.status === 'queued' && (!m.after || m.after <= at); }).slice(0, Math.min(10, left, max - sent))
        .map(function (m) { update_('Outbox', m, { status: 'sending', sentAt: now_() }); return clean_(m); });
    });
    if (!batch || !batch.length) break;
    var results = {};
    batch.forEach(function (m) {
      try { var msg = build_(m); if (msg) MailApp.sendEmail(msg); results[m.id] = msg ? '' : 'skip'; } catch (e) { results[m.id] = String(e.message || e).slice(0, 300) || 'Error'; }
    });
    for (var t = 0; t < 3; t++) {
      var saved = lockDo_(function () {
        batch.forEach(function (b) {
          var m = find_('Outbox', 'id', b.id), tries = Number(m.tries) + 1, err = results[b.id], skip = err === 'skip';
          update_('Outbox', m, { tries: tries, status: skip ? 'skipped' : !err ? 'sent' : tries < 3 ? 'queued' : 'failed', error: skip ? '' : err, sentAt: now_() });
        });
        return true;
      });
      if (saved) break;
    }
    sent += batch.length; left -= batch.length;
    if (batch.length < 10) break;
  }
  return sent;
}

function logoUrl_(key, file) { var u = settings_().siteUrl || SITE_LINK, own = json_(settings_().words, {})[key], l = own ? links_()[own] || own : ''; return (/^(data|img)\//.test(l) ? u + l : /^https:/.test(l) ? l : u + 'img/' + file); }
// Every email uses this: both logos, and the colours chosen for the website.
function shell_(title, inner) {
  var s = settings_(), w = json_(s.words, {}), m = s.colorMain, pale = mix_(s.colorLight, 255, .45);
  return '<div style="background:' + s.colorLight + ';padding:20px 10px;font-family:Arial,Helvetica,sans-serif;color:#2b1420;font-size:16px;line-height:1.5"><div style="max-width:560px;margin:0 auto;background:#fff;border-radius:14px;overflow:hidden">' +
    '<div style="background:' + m + ';color:#fff;border-bottom:4px solid ' + s.colorAccent + '"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:18px 24px 6px"><img src="' + esc_(logoUrl_('imgGitam', 'mail-gitam.png')) + '" height="44" alt="GITAM" style="height:44px;width:auto;border:0;font-weight:bold;color:#fff"></td><td align="right" style="padding:18px 24px 6px"><img src="' + esc_(logoUrl_('imgIete', 'mail-iete.png')) + '" height="52" alt="IETE" style="height:52px;width:auto;border:0;font-weight:bold;color:#fff"></td></tr></table>' +
    '<div style="padding:6px 24px 18px;font-size:24px;font-weight:bold">' + esc_(s.festName) + '</div></div><div style="padding:24px"><h2 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:' + m + '">' + esc_(title) + '</h2>' + inner +
    '</div><div style="padding:16px 24px;background:' + pale + ';font-size:13px;color:#4a3039">Questions? Write to <a href="mailto:' + esc_(s.contactEmail) + '" style="color:' + m + '">' + esc_(s.contactEmail) + '</a>. We never ask for your UPI PIN, OTP or password.<br><br><b>' + esc_(w.footer || CHAPTER) + '</b><br>' + esc_(w.address || ADDRESS) + '</div></div></div>';
}
function link_(url, label) { return '<p style="margin:18px 0"><a href="' + esc_(url) + '" style="background:' + settings_().colorMain + ';color:#fff;padding:13px 22px;text-decoration:none;font-weight:bold;display:inline-block;border-radius:8px">' + esc_(label) + '</a></p>'; }
function line_(k, v) { return v ? '<tr><td style="padding:5px 14px 5px 0;color:#6b5059;vertical-align:top">' + esc_(k) + '</td><td style="padding:5px 0"><b>' + esc_(v) + '</b></td></tr>' : ''; }
function day_(iso) { if (!iso) return ''; var p = iso.slice(0, 10).split('-'); return Number(p[2]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][p[1] - 1] + ' ' + p[0]; }
function button_(hash, label) { var u = settings_().siteUrl; return u ? link_(u + '#' + hash, label) : ''; }

function build_(m) {
  var p = json_(m.payload, {}), s = settings_();
  var out = { to: m.to, subject: m.subject, name: s.festName, replyTo: s.contactEmail }, r = p.regId ? find_('Registrations', 'regId', p.regId) : null;
  var ev = r ? find_('Events', 'id', r.eventId) : null;
  var facts = r ? '<table style="border-collapse:collapse">' + line_('Registration', r.regId) + line_('Event', ev.name) + line_('Team', r.teamName) + line_('Amount', Number(r.amount) ? 'Rs ' + r.amount : 'Free') + line_('UTR', r.utr) + '</table>' : '';
  var hi = r ? '<p>Hi ' + esc_(r.leaderName) + ',</p>' : '';
  if (m.type === 'received') out.htmlBody = shell_('We got your payment details', hi + '<p>Our team checks payments by hand every day at about ' + esc_(s.checkTime) + '. You will get your pass within <b>' + esc_(s.confirmHours) + ' hours</b>. Your registration is not confirmed until then.</p>' + facts);
  else if (m.type === 'finish') out.htmlBody = shell_('Complete your registration', hi + '<p>This registration still needs a correct payment ID.</p>' + facts + button_('pay-' + r.regId + '-' + r.key, 'Open my registration'));
  else if (m.type === 'rejected') out.htmlBody = shell_('We could not match your payment', hi + '<p><b>Reason:</b> ' + esc_(r.note) + '</p><p>Please check the 12-digit UTR in your UPI app and send it again. <b>Do not pay a second time</b> if money was already taken from your account.</p>' + facts + button_('pay-' + r.regId + '-' + r.key, 'Correct my payment details'));
  else if (m.type === 'refunded') out.htmlBody = shell_('Refund update', hi + '<p>' + esc_(r.note) + '</p>' + facts + '<p>This registration is now closed and its pass does not work for this event.</p>');
  else if (m.type === 'cancelled') out.htmlBody = shell_('Registration cancelled', hi + '<p><b>Reason:</b> ' + esc_(r.note) + '</p>' + facts);
  else if (m.type === 'note') out.htmlBody = shell_(p.title, '<p>' + esc_(p.text).replace(/\n/g, '<br>') + '</p>');
  else if (m.type === 'msg') {
    var b = find_('Messages', 'id', p.batch), q = json_(b && b.payload, {}); if (!b || b.status === 'cancelled') return null;
    out.htmlBody = shell_(b.subject, letter_(q, p.name)); out.inlineImages = {};
    (q.images || []).forEach(function (id, i) { out.inlineImages['m' + i] = blob_(id); }); if (q.thumb) out.inlineImages.v = blob_(q.thumb);
    if (q.pdf) out.attachments = [blob_(q.pdf)];
  }
  else if (m.type === 'cert') {
    out.htmlBody = shell_('Your certificate', '<p>Hi ' + esc_(p.name) + ',</p><p>Thank you for taking part in <b>' + esc_(p.event) + '</b>. Your certificate is attached.</p>' + (p.test ? '<p>This is a test. No participant received it.</p>' : '<p>Certificate number: <b>' + esc_(p.certId) + '</b></p>' + button_('cert-' + p.certId, 'Check this certificate online')));
    out.attachments = [DriveApp.getFileById(p.file).getBlob()];
  } else if (m.type === 'pass') {
    var person = find_('People', 'email', p.email), list = myEntries_(p.email);
    if (!person || !list.length) return null;                 // moved or cancelled meanwhile: nothing to send
    out.inlineImages = { qr: qrBlob_('I2R' + person.token) };
    out.htmlBody = shell_(p.title || 'Your entry pass', '<p>Hi ' + esc_(list[0].entry.name) + ',</p><p>Show this QR code at the entry of each event. It is one pass for all your events. Do not share it: each event lets it in only once.</p><p style="text-align:center"><img src="cid:qr" width="240" height="240" alt="Your QR pass"></p>' +
      list.map(function (x) {
        return '<div style="background:' + mix_(s.colorLight, 255, .45) + ';border-left:4px solid ' + s.colorAccent + ';padding:12px 16px;margin:0 0 10px"><b style="font-size:17px">' + esc_(x.event.name) + '</b><table style="border-collapse:collapse">' + line_('Ticket', x.entry.ticket || 'Payment being checked') + line_('Team', x.reg.teamName) +
          line_('Date', [day_(x.event.date), x.event.time].filter(String).join(', ')) + line_('Venue', x.event.venue) + '</table>' + (x.reg.status === 'confirmed' && x.event.whatsapp ? '<a href="' + esc_(x.event.whatsapp) + '">Join the WhatsApp group</a>' : '') + '</div>';
      }).join('') + button_('pass-' + person.token, 'Open my pass online') + (p.receipt ? '<p>Your payment receipt is attached.</p>' : ''));
    if (p.receipt && r) out.attachments = [receipt_(r, ev)];
  } else throw new Error('Unknown email type');
  return out;
}
function qrBlob_(text) {
  var q = qrcode(0, 'M'); q.addData(text, 'Alphanumeric'); q.make();
  return Utilities.newBlob(Utilities.base64Decode(q.createDataURL(8, 32).split(',')[1]), 'image/gif', 'pass.gif');
}
function receipt_(r, ev) {
  var row = function (k, v) { return v ? '<tr><td style="padding:8px 30px 8px 0;color:#666">' + esc_(k) + '</td><td style="padding:8px 0"><b>' + esc_(v) + '</b></td></tr>' : ''; };
  var html = '<html><body style="font-family:Arial,Helvetica,sans-serif;color:#222;font-size:14px"><div style="background-color:' + settings_().colorMain + ';color:#ffffff;padding:24px"><div style="font-size:24px;font-weight:bold">' + esc_(settings_().festName) + '</div><div>' + esc_(CHAPTER) + '</div><div>' + esc_(ADDRESS) + '</div></div>' +
    '<h1 style="font-size:22px;margin:28px 0 10px">Payment receipt</h1><table>' + row('Receipt number', r.receiptNo) + row('Date', day_(Utilities.formatDate(new Date(r.decidedAt), TZ, 'yyyy-MM-dd'))) + row('Received from', r.leaderName) + row('Registration', r.regId) + row('Event', ev.name) +
    row('Team', r.teamName ? r.teamName + ' (' + r.people + ' members)' : '') + row('Paid by', r.payId ? 'Online (Razorpay)' : r.utr ? 'UPI' : r.note.replace('Added by admin. ', '')) + row('Payment ID', r.payId) + row('UTR', r.utr) + '</table><div style="font-size:26px;font-weight:bold;margin:24px 0">Rs ' + esc_(r.amount) + '</div><p style="color:#666">For questions write to ' + esc_(settings_().contactEmail) + '. This receipt was made by computer and needs no signature.</p></body></html>';
  return Utilities.newBlob(html, 'text/html', 'receipt.html').getAs('application/pdf').setName('Receipt-' + r.regId + '.pdf');
}

/* ---------- runs by itself every minute ---------- */
function tick() {
  MEMO = {};
  prop_('LAST_TICK', now_());
  sendQueue_(100);
  var minute = new Date().getMinutes();
  if (minute % 5 === 0) { sweepOrders_(minute === 0 ? 72 : 3); MEMO = {}; }
  if (prop_('GITHUB_TOKEN')) {                                // GitHub asks for at most 10 updates an hour
    var t = Date.now(), ago = t - Number(prop_('LAST_PUBLISH') || 0), hour = json_(prop_('PUBLISHES'), []).filter(function (x) { return t - x < 3600000; }).length;
    if ((prop_('DIRTY') && t - Number(prop_('DIRTY')) > 40000 && (hour < 8 || ago > 10 * 60000)) || (prop_('DIRTY_SEATS') && ago > 30 * 60000)) publish_(false);
  }
  MEMO = {};
  var today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'), time = Utilities.formatDate(new Date(), TZ, 'HH:mm');
  if (time >= settings_().checkTime && prop_('LAST_REMINDER') !== today) {
    prop_('LAST_REMINDER', today);
    var wait = rows_('Registrations').filter(function (r) { return r.status === 'submitted'; }).length;
    if (wait) lockDo_(function () { rows_('Staff').filter(function (x) { return can_(x, 'payments'); }).forEach(function (x) { mail_(x.email, wait + ' payments to check today', 'note', { title: 'Time to check payments', text: wait + ' registrations are waiting. Open the bank statement and the Admin page, then confirm them.' }); }); });
  }
  if (time >= '21:00' && prop_('LAST_DIGEST') !== today) { prop_('LAST_DIGEST', today); lockDo_(function () { digest_(today); return true; }); MEMO = {}; }
  if (settings_().remindDay === 'yes' && time >= '10:00' && prop_('LAST_DAYBEFORE') !== today) {
    prop_('LAST_DAYBEFORE', today);
    var next = Utilities.formatDate(new Date(Date.now() + 86400000), TZ, 'yyyy-MM-dd');
    lockDo_(function () {
      rows_('Events').filter(function (e) { return e.date === next; }).forEach(function (e) {
        var ok = {}; rows_('Registrations').forEach(function (r) { if (r.eventId === e.id && r.status === 'confirmed') ok[r.regId] = 1; });
        rows_('Entries').forEach(function (x) { if (ok[x.regId]) mail_(x.email, 'Tomorrow: ' + e.name + ', ' + settings_().festName, 'pass', { email: x.email, title: 'See you tomorrow at ' + e.name }); });
      });
      return true;
    });
    MEMO = {};
  }
  if (time >= '02:00' && prop_('LAST_BACKUP') !== today) { prop_('LAST_BACKUP', today); backup_(today); MEMO = {}; sweepPhotos_(); }
}
function backup_(day) {
  var f = folder_('Backups'), it, all = [];
  DriveApp.getFileById(prop_('SHEET_ID')).makeCopy('Backup ' + day, f);
  it = f.getFiles(); while (it.hasNext()) all.push(it.next());
  all.sort(function (a, b) { return a.getName() < b.getName() ? 1 : -1; }).slice(21).forEach(function (x) { x.setTrashed(true); });
}

/* ---------- run once ---------- */
function setup() {
  MEMO = {};
  var folder, made = !prop_('SHEET_ID');
  if (made) {
    folder = DriveApp.createFolder('iSquareR 2K27 website');
    prop_('FOLDER_ID', folder.getId());
    var ss = SpreadsheetApp.create('iSquareR 2K27 data');
    prop_('SHEET_ID', ss.getId());
    DriveApp.getFileById(ss.getId()).moveTo(folder);
  }
  var b = book_();
  for (var name in TABLES) {
    var sh = b.getSheetByName(name) || b.insertSheet(name), head = TABLES[name];
    if (sh.getLastRow() > 0) {                                // an older sheet: add the columns that are new
      var have = sh.getDataRange().getDisplayValues()[0];
      head.filter(function (h) { return have.indexOf(h) < 0; }).forEach(function (h, i) { sh.getRange(1, have.length + 1 + i, 1, 1).setNumberFormat('@').setValues([[h]]); });
    }
    if (sh.getLastRow() === 0) { sh.getRange(1, 1, 1, head.length).setNumberFormat('@').setValues([head]); sh.setFrozenRows(1); }
  }
  var heads = {}; for (var hn in TABLES) heads[hn] = b.getSheetByName(hn).getDataRange().getDisplayValues()[0]; prop_('HEADS', JSON.stringify(heads));
  for (var vn in TABLES) CacheService.getScriptCache().remove('v_' + vn);
  MEMO = {}; b = book_();
  var first = b.getSheetByName('Sheet1'); if (first) b.deleteSheet(first);
  if (!rows_('Staff').length) insert_('Staff', [{ email: Session.getEffectiveUser().getEmail().toLowerCase(), name: 'IETE admin', role: 'admin', events: '', added: now_() }]);
  if (!rows_('Events').length) insert_('Events', SEED_EVENTS.map(function (e, i) {
    return { id: e[0], code: e[1], name: e[2], short: e[3], description: e[4], poster: 'img/ev-' + e[0] + '.jpg', fee: '', feePer: 'entry', mode: e[5], minTeam: e[5] === 'solo' ? 1 : 2, maxTeam: e[5] === 'solo' ? 1 : 4, status: 'soon', questions: '[]', order: i + 1 };
  }));
  if (!rows_('Sponsors').length) insert_('Sponsors', ['FourthSquare', 'Fluentgrid', 'Yo! Vizag', 'Hello Vizag', 'Ramsons Overseas', 'VLCC', 'Monster Energy', 'Trends', 'A Square Gokarting', 'ACE Engineering Academy', "McDonald's", 'Vysyaraju Jewellers', 'Ivy Overseas'].map(function (n, i) {
    return { id: 'past' + (i + 1), name: n, tier: 'Past supporter', logo: 'img/past' + (i + 1) + '.png', order: i + 1, status: 'shown' };
  }));
  SpreadsheetApp.flush();
  if (!prop_('SECRET')) prop_('SECRET', uid_() + uid_());
  prop_('VERSION', VERSION); changed_(); CacheService.getScriptCache().remove('content');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  if (prop_('GITHUB_TOKEN')) { var p = publish_(false); console.log(p.error ? 'FAST COPY FAILED. ' + prop_('PUBLISH_ERROR') : 'FAST COPY IS WORKING.'); }
  else console.log('The fast copy is off: no GITHUB_TOKEN yet. The website works, but slowly.');
  MEMO = {}; b = book_();
  console.log('SETUP DONE. First admin: ' + rows_('Staff')[0].email + '\nData sheet: ' + b.getUrl() + '\nNext: Deploy > Manage deployments > pencil > New version > Deploy.');
}
var SEED_EVENTS = [
  ['tech-expo', 'TE', 'Tech Expo', 'Working models and student projects in AI, robotics and IoT', 'Bring a working model or project and show it to students, faculty and guests.', 'both'],
  ['robo-race', 'RR', 'Robo Race', 'Student-built robots on a tough track', 'Build your robot and race it against other teams on our track.', 'team'],
  ['workshops', 'WS', 'Workshops', 'Hands-on sessions with experts', 'Learn by doing, with people who work in the field.', 'solo'],
  ['paper', 'PP', 'Paper Presentations', 'New research by young engineers', 'Present your research paper to a panel and answer their questions.', 'both'],
  ['art-expo', 'AE', 'Art Expo', 'Paintings, sketches and mandalas', 'Display your artwork for the whole campus to see.', 'solo'],
  ['in-spotlight', 'IS', 'In Spotlight', 'Team challenges and a photo contest', 'Fun team challenges, plus a photo contest for people with a good eye.', 'both']
];

return { doPost: doPost, setup: setup, tick: tick, build: build_ };
})(G.SpreadsheetApp, G.DriveApp, G.MailApp, G.CacheService, G.PropertiesService, G.LockService, G.Utilities, G.ContentService, G.ScriptApp, G.Session, G.UrlFetchApp); }
if (typeof module !== 'undefined') module.exports = makeBackend;
