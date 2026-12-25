// Generated from EmbeddedLanguage.g4 by ANTLR 4.13.2
// jshint ignore: start
import antlr4 from 'antlr4';
const serializedATN = [4,1,44,231,2,0,7,0,2,1,7,1,2,2,7,2,2,3,7,3,2,4,7,
4,2,5,7,5,2,6,7,6,2,7,7,7,2,8,7,8,2,9,7,9,2,10,7,10,2,11,7,11,2,12,7,12,
2,13,7,13,2,14,7,14,2,15,7,15,2,16,7,16,2,17,7,17,2,18,7,18,2,19,7,19,2,
20,7,20,2,21,7,21,2,22,7,22,2,23,7,23,2,24,7,24,1,0,5,0,52,8,0,10,0,12,0,
55,9,0,1,0,1,0,1,1,1,1,1,1,1,2,1,2,1,2,3,2,65,8,2,1,3,1,3,5,3,69,8,3,10,
3,12,3,72,9,3,1,3,1,3,1,4,1,4,1,4,1,4,1,4,1,4,1,5,1,5,1,5,1,5,1,6,1,6,1,
6,1,6,1,6,1,6,1,6,1,6,3,6,94,8,6,3,6,96,8,6,1,7,1,7,1,8,1,8,1,8,5,8,103,
8,8,10,8,12,8,106,9,8,1,9,1,9,1,9,5,9,111,8,9,10,9,12,9,114,9,9,1,10,1,10,
1,10,5,10,119,8,10,10,10,12,10,122,9,10,1,11,1,11,1,11,5,11,127,8,11,10,
11,12,11,130,9,11,1,12,1,12,1,12,3,12,135,8,12,1,13,1,13,1,13,5,13,140,8,
13,10,13,12,13,143,9,13,1,14,1,14,1,14,5,14,148,8,14,10,14,12,14,151,9,14,
1,15,1,15,1,15,3,15,156,8,15,1,16,1,16,1,16,1,16,1,16,1,16,1,16,1,16,1,16,
1,16,1,16,3,16,169,8,16,1,17,1,17,1,17,5,17,174,8,17,10,17,12,17,177,9,17,
1,18,1,18,1,18,1,18,5,18,183,8,18,10,18,12,18,186,9,18,3,18,188,8,18,1,18,
1,18,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,19,1,20,1,20,1,21,1,21,1,
21,1,21,1,21,1,22,1,22,1,22,1,22,1,22,1,22,1,22,1,23,1,23,1,23,1,23,1,23,
5,23,220,8,23,10,23,12,23,223,9,23,3,23,225,8,23,1,23,1,23,1,24,1,24,1,24,
0,0,25,0,2,4,6,8,10,12,14,16,18,20,22,24,26,28,30,32,34,36,38,40,42,44,46,
48,0,7,1,0,14,15,2,0,16,17,20,21,1,0,24,25,1,0,26,28,2,0,24,25,29,29,1,0,
9,11,2,0,6,8,39,40,231,0,53,1,0,0,0,2,58,1,0,0,0,4,64,1,0,0,0,6,66,1,0,0,
0,8,75,1,0,0,0,10,81,1,0,0,0,12,85,1,0,0,0,14,97,1,0,0,0,16,99,1,0,0,0,18,
107,1,0,0,0,20,115,1,0,0,0,22,123,1,0,0,0,24,131,1,0,0,0,26,136,1,0,0,0,
28,144,1,0,0,0,30,155,1,0,0,0,32,168,1,0,0,0,34,170,1,0,0,0,36,178,1,0,0,
0,38,191,1,0,0,0,40,200,1,0,0,0,42,202,1,0,0,0,44,207,1,0,0,0,46,214,1,0,
0,0,48,228,1,0,0,0,50,52,3,4,2,0,51,50,1,0,0,0,52,55,1,0,0,0,53,51,1,0,0,
0,53,54,1,0,0,0,54,56,1,0,0,0,55,53,1,0,0,0,56,57,5,0,0,1,57,1,1,0,0,0,58,
59,3,14,7,0,59,60,5,0,0,1,60,3,1,0,0,0,61,65,3,8,4,0,62,65,3,12,6,0,63,65,
3,10,5,0,64,61,1,0,0,0,64,62,1,0,0,0,64,63,1,0,0,0,65,5,1,0,0,0,66,70,5,
32,0,0,67,69,3,4,2,0,68,67,1,0,0,0,69,72,1,0,0,0,70,68,1,0,0,0,70,71,1,0,
0,0,71,73,1,0,0,0,72,70,1,0,0,0,73,74,5,33,0,0,74,7,1,0,0,0,75,76,5,1,0,
0,76,77,5,41,0,0,77,78,5,22,0,0,78,79,3,14,7,0,79,80,5,38,0,0,80,9,1,0,0,
0,81,82,5,4,0,0,82,83,3,14,7,0,83,84,5,38,0,0,84,11,1,0,0,0,85,86,5,2,0,
0,86,87,5,30,0,0,87,88,3,14,7,0,88,89,5,31,0,0,89,95,3,6,3,0,90,93,5,3,0,
0,91,94,3,12,6,0,92,94,3,6,3,0,93,91,1,0,0,0,93,92,1,0,0,0,94,96,1,0,0,0,
95,90,1,0,0,0,95,96,1,0,0,0,96,13,1,0,0,0,97,98,3,16,8,0,98,15,1,0,0,0,99,
104,3,18,9,0,100,101,5,19,0,0,101,103,3,18,9,0,102,100,1,0,0,0,103,106,1,
0,0,0,104,102,1,0,0,0,104,105,1,0,0,0,105,17,1,0,0,0,106,104,1,0,0,0,107,
112,3,20,10,0,108,109,5,18,0,0,109,111,3,20,10,0,110,108,1,0,0,0,111,114,
1,0,0,0,112,110,1,0,0,0,112,113,1,0,0,0,113,19,1,0,0,0,114,112,1,0,0,0,115,
120,3,22,11,0,116,117,7,0,0,0,117,119,3,22,11,0,118,116,1,0,0,0,119,122,
1,0,0,0,120,118,1,0,0,0,120,121,1,0,0,0,121,21,1,0,0,0,122,120,1,0,0,0,123,
128,3,24,12,0,124,125,7,1,0,0,125,127,3,24,12,0,126,124,1,0,0,0,127,130,
1,0,0,0,128,126,1,0,0,0,128,129,1,0,0,0,129,23,1,0,0,0,130,128,1,0,0,0,131,
134,3,26,13,0,132,133,5,5,0,0,133,135,3,26,13,0,134,132,1,0,0,0,134,135,
1,0,0,0,135,25,1,0,0,0,136,141,3,28,14,0,137,138,7,2,0,0,138,140,3,28,14,
0,139,137,1,0,0,0,140,143,1,0,0,0,141,139,1,0,0,0,141,142,1,0,0,0,142,27,
1,0,0,0,143,141,1,0,0,0,144,149,3,30,15,0,145,146,7,3,0,0,146,148,3,30,15,
0,147,145,1,0,0,0,148,151,1,0,0,0,149,147,1,0,0,0,149,150,1,0,0,0,150,29,
1,0,0,0,151,149,1,0,0,0,152,153,7,4,0,0,153,156,3,30,15,0,154,156,3,32,16,
0,155,152,1,0,0,0,155,154,1,0,0,0,156,31,1,0,0,0,157,169,3,48,24,0,158,169,
3,36,18,0,159,169,3,34,17,0,160,169,3,38,19,0,161,169,3,42,21,0,162,169,
3,44,22,0,163,169,3,46,23,0,164,165,5,30,0,0,165,166,3,14,7,0,166,167,5,
31,0,0,167,169,1,0,0,0,168,157,1,0,0,0,168,158,1,0,0,0,168,159,1,0,0,0,168,
160,1,0,0,0,168,161,1,0,0,0,168,162,1,0,0,0,168,163,1,0,0,0,168,164,1,0,
0,0,169,33,1,0,0,0,170,175,5,41,0,0,171,172,5,36,0,0,172,174,5,41,0,0,173,
171,1,0,0,0,174,177,1,0,0,0,175,173,1,0,0,0,175,176,1,0,0,0,176,35,1,0,0,
0,177,175,1,0,0,0,178,187,5,34,0,0,179,184,3,14,7,0,180,181,5,37,0,0,181,
183,3,14,7,0,182,180,1,0,0,0,183,186,1,0,0,0,184,182,1,0,0,0,184,185,1,0,
0,0,185,188,1,0,0,0,186,184,1,0,0,0,187,179,1,0,0,0,187,188,1,0,0,0,188,
189,1,0,0,0,189,190,5,35,0,0,190,37,1,0,0,0,191,192,3,40,20,0,192,193,5,
30,0,0,193,194,3,14,7,0,194,195,5,37,0,0,195,196,5,41,0,0,196,197,5,23,0,
0,197,198,3,14,7,0,198,199,5,31,0,0,199,39,1,0,0,0,200,201,7,5,0,0,201,41,
1,0,0,0,202,203,5,12,0,0,203,204,5,30,0,0,204,205,3,14,7,0,205,206,5,31,
0,0,206,43,1,0,0,0,207,208,5,13,0,0,208,209,5,30,0,0,209,210,3,14,7,0,210,
211,5,37,0,0,211,212,3,14,7,0,212,213,5,31,0,0,213,45,1,0,0,0,214,215,5,
41,0,0,215,224,5,30,0,0,216,221,3,14,7,0,217,218,5,37,0,0,218,220,3,14,7,
0,219,217,1,0,0,0,220,223,1,0,0,0,221,219,1,0,0,0,221,222,1,0,0,0,222,225,
1,0,0,0,223,221,1,0,0,0,224,216,1,0,0,0,224,225,1,0,0,0,225,226,1,0,0,0,
226,227,5,31,0,0,227,47,1,0,0,0,228,229,7,6,0,0,229,49,1,0,0,0,19,53,64,
70,93,95,104,112,120,128,134,141,149,155,168,175,184,187,221,224];


const atn = new antlr4.atn.ATNDeserializer().deserialize(serializedATN);

const decisionsToDFA = atn.decisionToState.map( (ds, index) => new antlr4.dfa.DFA(ds, index) );

const sharedContextCache = new antlr4.atn.PredictionContextCache();

export default class EmbeddedLanguageParser extends antlr4.Parser {

    static grammarFileName = "EmbeddedLanguage.g4";
    static literalNames = [ null, "'const'", "'if'", "'else'", "'return'", 
                            "'in'", "'true'", "'false'", "'null'", "'all'", 
                            "'any'", "'none'", "'len'", "'contains'", "'=='", 
                            "'!='", "'<='", "'>='", "'&&'", "'||'", "'<'", 
                            "'>'", "'='", "'=>'", "'+'", "'-'", "'*'", "'/'", 
                            "'%'", "'!'", "'('", "')'", "'{'", "'}'", "'['", 
                            "']'", "'.'", "','", "';'" ];
    static symbolicNames = [ null, "CONST", "IF", "ELSE", "RETURN", "IN", 
                             "TRUE", "FALSE", "NULL", "ALL", "ANY", "NONE", 
                             "LEN", "CONTAINS", "EQUAL", "NOT_EQUAL", "LESS_EQUAL", 
                             "GREATER_EQUAL", "AND", "OR", "LESS", "GREATER", 
                             "ASSIGN", "ARROW", "PLUS", "MINUS", "STAR", 
                             "SLASH", "PERCENT", "NOT", "LPAREN", "RPAREN", 
                             "LBRACE", "RBRACE", "LBRACKET", "RBRACKET", 
                             "DOT", "COMMA", "SEMICOLON", "NUMBER", "STRING", 
                             "IDENT", "LINE_COMMENT", "BLOCK_COMMENT", "WS" ];
    static ruleNames = [ "program", "expressionSource", "statement", "block", 
                         "constDecl", "returnStatement", "ifStatement", 
                         "expression", "orExpression", "andExpression", 
                         "equalityExpression", "comparisonExpression", "membershipExpression", 
                         "additiveExpression", "multiplicativeExpression", 
                         "unaryExpression", "primary", "reference", "listLiteral", 
                         "quantifierExpression", "quantifier", "lengthExpression", 
                         "containsExpression", "callExpression", "literal" ];

    constructor(input) {
        super(input);
        this._interp = new antlr4.atn.ParserATNSimulator(this, atn, decisionsToDFA, sharedContextCache);
        this.ruleNames = EmbeddedLanguageParser.ruleNames;
        this.literalNames = EmbeddedLanguageParser.literalNames;
        this.symbolicNames = EmbeddedLanguageParser.symbolicNames;
    }



	program() {
	    let localctx = new ProgramContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 0, EmbeddedLanguageParser.RULE_program);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 53;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while((((_la) & ~0x1f) === 0 && ((1 << _la) & 22) !== 0)) {
	            this.state = 50;
	            this.statement();
	            this.state = 55;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	        this.state = 56;
	        this.match(EmbeddedLanguageParser.EOF);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	expressionSource() {
	    let localctx = new ExpressionSourceContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 2, EmbeddedLanguageParser.RULE_expressionSource);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 58;
	        this.expression();
	        this.state = 59;
	        this.match(EmbeddedLanguageParser.EOF);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	statement() {
	    let localctx = new StatementContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 4, EmbeddedLanguageParser.RULE_statement);
	    try {
	        this.state = 64;
	        this._errHandler.sync(this);
	        switch(this._input.LA(1)) {
	        case 1:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 61;
	            this.constDecl();
	            break;
	        case 2:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 62;
	            this.ifStatement();
	            break;
	        case 4:
	            this.enterOuterAlt(localctx, 3);
	            this.state = 63;
	            this.returnStatement();
	            break;
	        default:
	            throw new antlr4.error.NoViableAltException(this);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	block() {
	    let localctx = new BlockContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 6, EmbeddedLanguageParser.RULE_block);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 66;
	        this.match(EmbeddedLanguageParser.LBRACE);
	        this.state = 70;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while((((_la) & ~0x1f) === 0 && ((1 << _la) & 22) !== 0)) {
	            this.state = 67;
	            this.statement();
	            this.state = 72;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	        this.state = 73;
	        this.match(EmbeddedLanguageParser.RBRACE);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	constDecl() {
	    let localctx = new ConstDeclContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 8, EmbeddedLanguageParser.RULE_constDecl);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 75;
	        this.match(EmbeddedLanguageParser.CONST);
	        this.state = 76;
	        this.match(EmbeddedLanguageParser.IDENT);
	        this.state = 77;
	        this.match(EmbeddedLanguageParser.ASSIGN);
	        this.state = 78;
	        this.expression();
	        this.state = 79;
	        this.match(EmbeddedLanguageParser.SEMICOLON);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	returnStatement() {
	    let localctx = new ReturnStatementContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 10, EmbeddedLanguageParser.RULE_returnStatement);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 81;
	        this.match(EmbeddedLanguageParser.RETURN);
	        this.state = 82;
	        this.expression();
	        this.state = 83;
	        this.match(EmbeddedLanguageParser.SEMICOLON);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	ifStatement() {
	    let localctx = new IfStatementContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 12, EmbeddedLanguageParser.RULE_ifStatement);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 85;
	        this.match(EmbeddedLanguageParser.IF);
	        this.state = 86;
	        this.match(EmbeddedLanguageParser.LPAREN);
	        this.state = 87;
	        this.expression();
	        this.state = 88;
	        this.match(EmbeddedLanguageParser.RPAREN);
	        this.state = 89;
	        this.block();
	        this.state = 95;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        if(_la===3) {
	            this.state = 90;
	            this.match(EmbeddedLanguageParser.ELSE);
	            this.state = 93;
	            this._errHandler.sync(this);
	            switch(this._input.LA(1)) {
	            case 2:
	                this.state = 91;
	                this.ifStatement();
	                break;
	            case 32:
	                this.state = 92;
	                this.block();
	                break;
	            default:
	                throw new antlr4.error.NoViableAltException(this);
	            }
	        }

	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	expression() {
	    let localctx = new ExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 14, EmbeddedLanguageParser.RULE_expression);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 97;
	        this.orExpression();
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	orExpression() {
	    let localctx = new OrExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 16, EmbeddedLanguageParser.RULE_orExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 99;
	        this.andExpression();
	        this.state = 104;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while(_la===19) {
	            this.state = 100;
	            this.match(EmbeddedLanguageParser.OR);
	            this.state = 101;
	            this.andExpression();
	            this.state = 106;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	andExpression() {
	    let localctx = new AndExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 18, EmbeddedLanguageParser.RULE_andExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 107;
	        this.equalityExpression();
	        this.state = 112;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while(_la===18) {
	            this.state = 108;
	            this.match(EmbeddedLanguageParser.AND);
	            this.state = 109;
	            this.equalityExpression();
	            this.state = 114;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	equalityExpression() {
	    let localctx = new EqualityExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 20, EmbeddedLanguageParser.RULE_equalityExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 115;
	        this.comparisonExpression();
	        this.state = 120;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while(_la===14 || _la===15) {
	            this.state = 116;
	            _la = this._input.LA(1);
	            if(!(_la===14 || _la===15)) {
	            this._errHandler.recoverInline(this);
	            }
	            else {
	            	this._errHandler.reportMatch(this);
	                this.consume();
	            }
	            this.state = 117;
	            this.comparisonExpression();
	            this.state = 122;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	comparisonExpression() {
	    let localctx = new ComparisonExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 22, EmbeddedLanguageParser.RULE_comparisonExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 123;
	        this.membershipExpression();
	        this.state = 128;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while((((_la) & ~0x1f) === 0 && ((1 << _la) & 3342336) !== 0)) {
	            this.state = 124;
	            _la = this._input.LA(1);
	            if(!((((_la) & ~0x1f) === 0 && ((1 << _la) & 3342336) !== 0))) {
	            this._errHandler.recoverInline(this);
	            }
	            else {
	            	this._errHandler.reportMatch(this);
	                this.consume();
	            }
	            this.state = 125;
	            this.membershipExpression();
	            this.state = 130;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	membershipExpression() {
	    let localctx = new MembershipExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 24, EmbeddedLanguageParser.RULE_membershipExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 131;
	        this.additiveExpression();
	        this.state = 134;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        if(_la===5) {
	            this.state = 132;
	            this.match(EmbeddedLanguageParser.IN);
	            this.state = 133;
	            this.additiveExpression();
	        }

	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	additiveExpression() {
	    let localctx = new AdditiveExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 26, EmbeddedLanguageParser.RULE_additiveExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 136;
	        this.multiplicativeExpression();
	        this.state = 141;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while(_la===24 || _la===25) {
	            this.state = 137;
	            _la = this._input.LA(1);
	            if(!(_la===24 || _la===25)) {
	            this._errHandler.recoverInline(this);
	            }
	            else {
	            	this._errHandler.reportMatch(this);
	                this.consume();
	            }
	            this.state = 138;
	            this.multiplicativeExpression();
	            this.state = 143;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	multiplicativeExpression() {
	    let localctx = new MultiplicativeExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 28, EmbeddedLanguageParser.RULE_multiplicativeExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 144;
	        this.unaryExpression();
	        this.state = 149;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while((((_la) & ~0x1f) === 0 && ((1 << _la) & 469762048) !== 0)) {
	            this.state = 145;
	            _la = this._input.LA(1);
	            if(!((((_la) & ~0x1f) === 0 && ((1 << _la) & 469762048) !== 0))) {
	            this._errHandler.recoverInline(this);
	            }
	            else {
	            	this._errHandler.reportMatch(this);
	                this.consume();
	            }
	            this.state = 146;
	            this.unaryExpression();
	            this.state = 151;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	unaryExpression() {
	    let localctx = new UnaryExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 30, EmbeddedLanguageParser.RULE_unaryExpression);
	    var _la = 0;
	    try {
	        this.state = 155;
	        this._errHandler.sync(this);
	        switch(this._input.LA(1)) {
	        case 24:
	        case 25:
	        case 29:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 152;
	            _la = this._input.LA(1);
	            if(!((((_la) & ~0x1f) === 0 && ((1 << _la) & 587202560) !== 0))) {
	            this._errHandler.recoverInline(this);
	            }
	            else {
	            	this._errHandler.reportMatch(this);
	                this.consume();
	            }
	            this.state = 153;
	            this.unaryExpression();
	            break;
	        case 6:
	        case 7:
	        case 8:
	        case 9:
	        case 10:
	        case 11:
	        case 12:
	        case 13:
	        case 30:
	        case 34:
	        case 39:
	        case 40:
	        case 41:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 154;
	            this.primary();
	            break;
	        default:
	            throw new antlr4.error.NoViableAltException(this);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	primary() {
	    let localctx = new PrimaryContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 32, EmbeddedLanguageParser.RULE_primary);
	    try {
	        this.state = 168;
	        this._errHandler.sync(this);
	        var la_ = this._interp.adaptivePredict(this._input,13,this._ctx);
	        switch(la_) {
	        case 1:
	            this.enterOuterAlt(localctx, 1);
	            this.state = 157;
	            this.literal();
	            break;

	        case 2:
	            this.enterOuterAlt(localctx, 2);
	            this.state = 158;
	            this.listLiteral();
	            break;

	        case 3:
	            this.enterOuterAlt(localctx, 3);
	            this.state = 159;
	            this.reference();
	            break;

	        case 4:
	            this.enterOuterAlt(localctx, 4);
	            this.state = 160;
	            this.quantifierExpression();
	            break;

	        case 5:
	            this.enterOuterAlt(localctx, 5);
	            this.state = 161;
	            this.lengthExpression();
	            break;

	        case 6:
	            this.enterOuterAlt(localctx, 6);
	            this.state = 162;
	            this.containsExpression();
	            break;

	        case 7:
	            this.enterOuterAlt(localctx, 7);
	            this.state = 163;
	            this.callExpression();
	            break;

	        case 8:
	            this.enterOuterAlt(localctx, 8);
	            this.state = 164;
	            this.match(EmbeddedLanguageParser.LPAREN);
	            this.state = 165;
	            this.expression();
	            this.state = 166;
	            this.match(EmbeddedLanguageParser.RPAREN);
	            break;

	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	reference() {
	    let localctx = new ReferenceContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 34, EmbeddedLanguageParser.RULE_reference);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 170;
	        this.match(EmbeddedLanguageParser.IDENT);
	        this.state = 175;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        while(_la===36) {
	            this.state = 171;
	            this.match(EmbeddedLanguageParser.DOT);
	            this.state = 172;
	            this.match(EmbeddedLanguageParser.IDENT);
	            this.state = 177;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	listLiteral() {
	    let localctx = new ListLiteralContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 36, EmbeddedLanguageParser.RULE_listLiteral);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 178;
	        this.match(EmbeddedLanguageParser.LBRACKET);
	        this.state = 187;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        if((((_la) & ~0x1f) === 0 && ((1 << _la) & 1660960704) !== 0) || ((((_la - 34)) & ~0x1f) === 0 && ((1 << (_la - 34)) & 225) !== 0)) {
	            this.state = 179;
	            this.expression();
	            this.state = 184;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	            while(_la===37) {
	                this.state = 180;
	                this.match(EmbeddedLanguageParser.COMMA);
	                this.state = 181;
	                this.expression();
	                this.state = 186;
	                this._errHandler.sync(this);
	                _la = this._input.LA(1);
	            }
	        }

	        this.state = 189;
	        this.match(EmbeddedLanguageParser.RBRACKET);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	quantifierExpression() {
	    let localctx = new QuantifierExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 38, EmbeddedLanguageParser.RULE_quantifierExpression);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 191;
	        this.quantifier();
	        this.state = 192;
	        this.match(EmbeddedLanguageParser.LPAREN);
	        this.state = 193;
	        this.expression();
	        this.state = 194;
	        this.match(EmbeddedLanguageParser.COMMA);
	        this.state = 195;
	        this.match(EmbeddedLanguageParser.IDENT);
	        this.state = 196;
	        this.match(EmbeddedLanguageParser.ARROW);
	        this.state = 197;
	        this.expression();
	        this.state = 198;
	        this.match(EmbeddedLanguageParser.RPAREN);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	quantifier() {
	    let localctx = new QuantifierContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 40, EmbeddedLanguageParser.RULE_quantifier);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 200;
	        _la = this._input.LA(1);
	        if(!((((_la) & ~0x1f) === 0 && ((1 << _la) & 3584) !== 0))) {
	        this._errHandler.recoverInline(this);
	        }
	        else {
	        	this._errHandler.reportMatch(this);
	            this.consume();
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	lengthExpression() {
	    let localctx = new LengthExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 42, EmbeddedLanguageParser.RULE_lengthExpression);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 202;
	        this.match(EmbeddedLanguageParser.LEN);
	        this.state = 203;
	        this.match(EmbeddedLanguageParser.LPAREN);
	        this.state = 204;
	        this.expression();
	        this.state = 205;
	        this.match(EmbeddedLanguageParser.RPAREN);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	containsExpression() {
	    let localctx = new ContainsExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 44, EmbeddedLanguageParser.RULE_containsExpression);
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 207;
	        this.match(EmbeddedLanguageParser.CONTAINS);
	        this.state = 208;
	        this.match(EmbeddedLanguageParser.LPAREN);
	        this.state = 209;
	        this.expression();
	        this.state = 210;
	        this.match(EmbeddedLanguageParser.COMMA);
	        this.state = 211;
	        this.expression();
	        this.state = 212;
	        this.match(EmbeddedLanguageParser.RPAREN);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	callExpression() {
	    let localctx = new CallExpressionContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 46, EmbeddedLanguageParser.RULE_callExpression);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 214;
	        this.match(EmbeddedLanguageParser.IDENT);
	        this.state = 215;
	        this.match(EmbeddedLanguageParser.LPAREN);
	        this.state = 224;
	        this._errHandler.sync(this);
	        _la = this._input.LA(1);
	        if((((_la) & ~0x1f) === 0 && ((1 << _la) & 1660960704) !== 0) || ((((_la - 34)) & ~0x1f) === 0 && ((1 << (_la - 34)) & 225) !== 0)) {
	            this.state = 216;
	            this.expression();
	            this.state = 221;
	            this._errHandler.sync(this);
	            _la = this._input.LA(1);
	            while(_la===37) {
	                this.state = 217;
	                this.match(EmbeddedLanguageParser.COMMA);
	                this.state = 218;
	                this.expression();
	                this.state = 223;
	                this._errHandler.sync(this);
	                _la = this._input.LA(1);
	            }
	        }

	        this.state = 226;
	        this.match(EmbeddedLanguageParser.RPAREN);
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}



	literal() {
	    let localctx = new LiteralContext(this, this._ctx, this.state);
	    this.enterRule(localctx, 48, EmbeddedLanguageParser.RULE_literal);
	    var _la = 0;
	    try {
	        this.enterOuterAlt(localctx, 1);
	        this.state = 228;
	        _la = this._input.LA(1);
	        if(!((((_la) & ~0x1f) === 0 && ((1 << _la) & 448) !== 0) || _la===39 || _la===40)) {
	        this._errHandler.recoverInline(this);
	        }
	        else {
	        	this._errHandler.reportMatch(this);
	            this.consume();
	        }
	    } catch (re) {
	    	if(re instanceof antlr4.error.RecognitionException) {
		        localctx.exception = re;
		        this._errHandler.reportError(this, re);
		        this._errHandler.recover(this, re);
		    } else {
		    	throw re;
		    }
	    } finally {
	        this.exitRule();
	    }
	    return localctx;
	}


}

EmbeddedLanguageParser.EOF = antlr4.Token.EOF;
EmbeddedLanguageParser.CONST = 1;
EmbeddedLanguageParser.IF = 2;
EmbeddedLanguageParser.ELSE = 3;
EmbeddedLanguageParser.RETURN = 4;
EmbeddedLanguageParser.IN = 5;
EmbeddedLanguageParser.TRUE = 6;
EmbeddedLanguageParser.FALSE = 7;
EmbeddedLanguageParser.NULL = 8;
EmbeddedLanguageParser.ALL = 9;
EmbeddedLanguageParser.ANY = 10;
EmbeddedLanguageParser.NONE = 11;
EmbeddedLanguageParser.LEN = 12;
EmbeddedLanguageParser.CONTAINS = 13;
EmbeddedLanguageParser.EQUAL = 14;
EmbeddedLanguageParser.NOT_EQUAL = 15;
EmbeddedLanguageParser.LESS_EQUAL = 16;
EmbeddedLanguageParser.GREATER_EQUAL = 17;
EmbeddedLanguageParser.AND = 18;
EmbeddedLanguageParser.OR = 19;
EmbeddedLanguageParser.LESS = 20;
EmbeddedLanguageParser.GREATER = 21;
EmbeddedLanguageParser.ASSIGN = 22;
EmbeddedLanguageParser.ARROW = 23;
EmbeddedLanguageParser.PLUS = 24;
EmbeddedLanguageParser.MINUS = 25;
EmbeddedLanguageParser.STAR = 26;
EmbeddedLanguageParser.SLASH = 27;
EmbeddedLanguageParser.PERCENT = 28;
EmbeddedLanguageParser.NOT = 29;
EmbeddedLanguageParser.LPAREN = 30;
EmbeddedLanguageParser.RPAREN = 31;
EmbeddedLanguageParser.LBRACE = 32;
EmbeddedLanguageParser.RBRACE = 33;
EmbeddedLanguageParser.LBRACKET = 34;
EmbeddedLanguageParser.RBRACKET = 35;
EmbeddedLanguageParser.DOT = 36;
EmbeddedLanguageParser.COMMA = 37;
EmbeddedLanguageParser.SEMICOLON = 38;
EmbeddedLanguageParser.NUMBER = 39;
EmbeddedLanguageParser.STRING = 40;
EmbeddedLanguageParser.IDENT = 41;
EmbeddedLanguageParser.LINE_COMMENT = 42;
EmbeddedLanguageParser.BLOCK_COMMENT = 43;
EmbeddedLanguageParser.WS = 44;

EmbeddedLanguageParser.RULE_program = 0;
EmbeddedLanguageParser.RULE_expressionSource = 1;
EmbeddedLanguageParser.RULE_statement = 2;
EmbeddedLanguageParser.RULE_block = 3;
EmbeddedLanguageParser.RULE_constDecl = 4;
EmbeddedLanguageParser.RULE_returnStatement = 5;
EmbeddedLanguageParser.RULE_ifStatement = 6;
EmbeddedLanguageParser.RULE_expression = 7;
EmbeddedLanguageParser.RULE_orExpression = 8;
EmbeddedLanguageParser.RULE_andExpression = 9;
EmbeddedLanguageParser.RULE_equalityExpression = 10;
EmbeddedLanguageParser.RULE_comparisonExpression = 11;
EmbeddedLanguageParser.RULE_membershipExpression = 12;
EmbeddedLanguageParser.RULE_additiveExpression = 13;
EmbeddedLanguageParser.RULE_multiplicativeExpression = 14;
EmbeddedLanguageParser.RULE_unaryExpression = 15;
EmbeddedLanguageParser.RULE_primary = 16;
EmbeddedLanguageParser.RULE_reference = 17;
EmbeddedLanguageParser.RULE_listLiteral = 18;
EmbeddedLanguageParser.RULE_quantifierExpression = 19;
EmbeddedLanguageParser.RULE_quantifier = 20;
EmbeddedLanguageParser.RULE_lengthExpression = 21;
EmbeddedLanguageParser.RULE_containsExpression = 22;
EmbeddedLanguageParser.RULE_callExpression = 23;
EmbeddedLanguageParser.RULE_literal = 24;

class ProgramContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_program;
    }

	EOF() {
	    return this.getToken(EmbeddedLanguageParser.EOF, 0);
	};

	statement = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(StatementContext);
	    } else {
	        return this.getTypedRuleContext(StatementContext,i);
	    }
	};


}



class ExpressionSourceContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_expressionSource;
    }

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	EOF() {
	    return this.getToken(EmbeddedLanguageParser.EOF, 0);
	};


}



class StatementContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_statement;
    }

	constDecl() {
	    return this.getTypedRuleContext(ConstDeclContext,0);
	};

	ifStatement() {
	    return this.getTypedRuleContext(IfStatementContext,0);
	};

	returnStatement() {
	    return this.getTypedRuleContext(ReturnStatementContext,0);
	};


}



class BlockContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_block;
    }

	LBRACE() {
	    return this.getToken(EmbeddedLanguageParser.LBRACE, 0);
	};

	RBRACE() {
	    return this.getToken(EmbeddedLanguageParser.RBRACE, 0);
	};

	statement = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(StatementContext);
	    } else {
	        return this.getTypedRuleContext(StatementContext,i);
	    }
	};


}



class ConstDeclContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_constDecl;
    }

	CONST() {
	    return this.getToken(EmbeddedLanguageParser.CONST, 0);
	};

	IDENT() {
	    return this.getToken(EmbeddedLanguageParser.IDENT, 0);
	};

	ASSIGN() {
	    return this.getToken(EmbeddedLanguageParser.ASSIGN, 0);
	};

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	SEMICOLON() {
	    return this.getToken(EmbeddedLanguageParser.SEMICOLON, 0);
	};


}



class ReturnStatementContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_returnStatement;
    }

	RETURN() {
	    return this.getToken(EmbeddedLanguageParser.RETURN, 0);
	};

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	SEMICOLON() {
	    return this.getToken(EmbeddedLanguageParser.SEMICOLON, 0);
	};


}



class IfStatementContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_ifStatement;
    }

	IF() {
	    return this.getToken(EmbeddedLanguageParser.IF, 0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};

	block = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(BlockContext);
	    } else {
	        return this.getTypedRuleContext(BlockContext,i);
	    }
	};

	ELSE() {
	    return this.getToken(EmbeddedLanguageParser.ELSE, 0);
	};

	ifStatement() {
	    return this.getTypedRuleContext(IfStatementContext,0);
	};


}



class ExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_expression;
    }

	orExpression() {
	    return this.getTypedRuleContext(OrExpressionContext,0);
	};


}



class OrExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_orExpression;
    }

	andExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(AndExpressionContext);
	    } else {
	        return this.getTypedRuleContext(AndExpressionContext,i);
	    }
	};

	OR = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.OR);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.OR, i);
	    }
	};



}



class AndExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_andExpression;
    }

	equalityExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(EqualityExpressionContext);
	    } else {
	        return this.getTypedRuleContext(EqualityExpressionContext,i);
	    }
	};

	AND = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.AND);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.AND, i);
	    }
	};



}



class EqualityExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_equalityExpression;
    }

	comparisonExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(ComparisonExpressionContext);
	    } else {
	        return this.getTypedRuleContext(ComparisonExpressionContext,i);
	    }
	};

	EQUAL = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.EQUAL);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.EQUAL, i);
	    }
	};


	NOT_EQUAL = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.NOT_EQUAL);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.NOT_EQUAL, i);
	    }
	};



}



class ComparisonExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_comparisonExpression;
    }

	membershipExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(MembershipExpressionContext);
	    } else {
	        return this.getTypedRuleContext(MembershipExpressionContext,i);
	    }
	};

	LESS = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.LESS);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.LESS, i);
	    }
	};


	LESS_EQUAL = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.LESS_EQUAL);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.LESS_EQUAL, i);
	    }
	};


	GREATER = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.GREATER);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.GREATER, i);
	    }
	};


	GREATER_EQUAL = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.GREATER_EQUAL);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.GREATER_EQUAL, i);
	    }
	};



}



class MembershipExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_membershipExpression;
    }

	additiveExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(AdditiveExpressionContext);
	    } else {
	        return this.getTypedRuleContext(AdditiveExpressionContext,i);
	    }
	};

	IN() {
	    return this.getToken(EmbeddedLanguageParser.IN, 0);
	};


}



class AdditiveExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_additiveExpression;
    }

	multiplicativeExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(MultiplicativeExpressionContext);
	    } else {
	        return this.getTypedRuleContext(MultiplicativeExpressionContext,i);
	    }
	};

	PLUS = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.PLUS);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.PLUS, i);
	    }
	};


	MINUS = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.MINUS);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.MINUS, i);
	    }
	};



}



class MultiplicativeExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_multiplicativeExpression;
    }

	unaryExpression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(UnaryExpressionContext);
	    } else {
	        return this.getTypedRuleContext(UnaryExpressionContext,i);
	    }
	};

	STAR = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.STAR);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.STAR, i);
	    }
	};


	SLASH = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.SLASH);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.SLASH, i);
	    }
	};


	PERCENT = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.PERCENT);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.PERCENT, i);
	    }
	};



}



class UnaryExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_unaryExpression;
    }

	unaryExpression() {
	    return this.getTypedRuleContext(UnaryExpressionContext,0);
	};

	NOT() {
	    return this.getToken(EmbeddedLanguageParser.NOT, 0);
	};

	PLUS() {
	    return this.getToken(EmbeddedLanguageParser.PLUS, 0);
	};

	MINUS() {
	    return this.getToken(EmbeddedLanguageParser.MINUS, 0);
	};

	primary() {
	    return this.getTypedRuleContext(PrimaryContext,0);
	};


}



class PrimaryContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_primary;
    }

	literal() {
	    return this.getTypedRuleContext(LiteralContext,0);
	};

	listLiteral() {
	    return this.getTypedRuleContext(ListLiteralContext,0);
	};

	reference() {
	    return this.getTypedRuleContext(ReferenceContext,0);
	};

	quantifierExpression() {
	    return this.getTypedRuleContext(QuantifierExpressionContext,0);
	};

	lengthExpression() {
	    return this.getTypedRuleContext(LengthExpressionContext,0);
	};

	containsExpression() {
	    return this.getTypedRuleContext(ContainsExpressionContext,0);
	};

	callExpression() {
	    return this.getTypedRuleContext(CallExpressionContext,0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};


}



class ReferenceContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_reference;
    }

	IDENT = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.IDENT);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.IDENT, i);
	    }
	};


	DOT = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.DOT);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.DOT, i);
	    }
	};



}



class ListLiteralContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_listLiteral;
    }

	LBRACKET() {
	    return this.getToken(EmbeddedLanguageParser.LBRACKET, 0);
	};

	RBRACKET() {
	    return this.getToken(EmbeddedLanguageParser.RBRACKET, 0);
	};

	expression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(ExpressionContext);
	    } else {
	        return this.getTypedRuleContext(ExpressionContext,i);
	    }
	};

	COMMA = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.COMMA);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.COMMA, i);
	    }
	};



}



class QuantifierExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_quantifierExpression;
    }

	quantifier() {
	    return this.getTypedRuleContext(QuantifierContext,0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	expression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(ExpressionContext);
	    } else {
	        return this.getTypedRuleContext(ExpressionContext,i);
	    }
	};

	COMMA() {
	    return this.getToken(EmbeddedLanguageParser.COMMA, 0);
	};

	IDENT() {
	    return this.getToken(EmbeddedLanguageParser.IDENT, 0);
	};

	ARROW() {
	    return this.getToken(EmbeddedLanguageParser.ARROW, 0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};


}



class QuantifierContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_quantifier;
    }

	ALL() {
	    return this.getToken(EmbeddedLanguageParser.ALL, 0);
	};

	ANY() {
	    return this.getToken(EmbeddedLanguageParser.ANY, 0);
	};

	NONE() {
	    return this.getToken(EmbeddedLanguageParser.NONE, 0);
	};


}



class LengthExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_lengthExpression;
    }

	LEN() {
	    return this.getToken(EmbeddedLanguageParser.LEN, 0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	expression() {
	    return this.getTypedRuleContext(ExpressionContext,0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};


}



class ContainsExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_containsExpression;
    }

	CONTAINS() {
	    return this.getToken(EmbeddedLanguageParser.CONTAINS, 0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	expression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(ExpressionContext);
	    } else {
	        return this.getTypedRuleContext(ExpressionContext,i);
	    }
	};

	COMMA() {
	    return this.getToken(EmbeddedLanguageParser.COMMA, 0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};


}



class CallExpressionContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_callExpression;
    }

	IDENT() {
	    return this.getToken(EmbeddedLanguageParser.IDENT, 0);
	};

	LPAREN() {
	    return this.getToken(EmbeddedLanguageParser.LPAREN, 0);
	};

	RPAREN() {
	    return this.getToken(EmbeddedLanguageParser.RPAREN, 0);
	};

	expression = function(i) {
	    if(i===undefined) {
	        i = null;
	    }
	    if(i===null) {
	        return this.getTypedRuleContexts(ExpressionContext);
	    } else {
	        return this.getTypedRuleContext(ExpressionContext,i);
	    }
	};

	COMMA = function(i) {
		if(i===undefined) {
			i = null;
		}
	    if(i===null) {
	        return this.getTokens(EmbeddedLanguageParser.COMMA);
	    } else {
	        return this.getToken(EmbeddedLanguageParser.COMMA, i);
	    }
	};



}



class LiteralContext extends antlr4.ParserRuleContext {

    constructor(parser, parent, invokingState) {
        if(parent===undefined) {
            parent = null;
        }
        if(invokingState===undefined || invokingState===null) {
            invokingState = -1;
        }
        super(parent, invokingState);
        this.parser = parser;
        this.ruleIndex = EmbeddedLanguageParser.RULE_literal;
    }

	TRUE() {
	    return this.getToken(EmbeddedLanguageParser.TRUE, 0);
	};

	FALSE() {
	    return this.getToken(EmbeddedLanguageParser.FALSE, 0);
	};

	NULL() {
	    return this.getToken(EmbeddedLanguageParser.NULL, 0);
	};

	NUMBER() {
	    return this.getToken(EmbeddedLanguageParser.NUMBER, 0);
	};

	STRING() {
	    return this.getToken(EmbeddedLanguageParser.STRING, 0);
	};


}




EmbeddedLanguageParser.ProgramContext = ProgramContext; 
EmbeddedLanguageParser.ExpressionSourceContext = ExpressionSourceContext; 
EmbeddedLanguageParser.StatementContext = StatementContext; 
EmbeddedLanguageParser.BlockContext = BlockContext; 
EmbeddedLanguageParser.ConstDeclContext = ConstDeclContext; 
EmbeddedLanguageParser.ReturnStatementContext = ReturnStatementContext; 
EmbeddedLanguageParser.IfStatementContext = IfStatementContext; 
EmbeddedLanguageParser.ExpressionContext = ExpressionContext; 
EmbeddedLanguageParser.OrExpressionContext = OrExpressionContext; 
EmbeddedLanguageParser.AndExpressionContext = AndExpressionContext; 
EmbeddedLanguageParser.EqualityExpressionContext = EqualityExpressionContext; 
EmbeddedLanguageParser.ComparisonExpressionContext = ComparisonExpressionContext; 
EmbeddedLanguageParser.MembershipExpressionContext = MembershipExpressionContext; 
EmbeddedLanguageParser.AdditiveExpressionContext = AdditiveExpressionContext; 
EmbeddedLanguageParser.MultiplicativeExpressionContext = MultiplicativeExpressionContext; 
EmbeddedLanguageParser.UnaryExpressionContext = UnaryExpressionContext; 
EmbeddedLanguageParser.PrimaryContext = PrimaryContext; 
EmbeddedLanguageParser.ReferenceContext = ReferenceContext; 
EmbeddedLanguageParser.ListLiteralContext = ListLiteralContext; 
EmbeddedLanguageParser.QuantifierExpressionContext = QuantifierExpressionContext; 
EmbeddedLanguageParser.QuantifierContext = QuantifierContext; 
EmbeddedLanguageParser.LengthExpressionContext = LengthExpressionContext; 
EmbeddedLanguageParser.ContainsExpressionContext = ContainsExpressionContext; 
EmbeddedLanguageParser.CallExpressionContext = CallExpressionContext; 
EmbeddedLanguageParser.LiteralContext = LiteralContext; 
