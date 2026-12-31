
let crypto = require('crypto')
let {Buffer} = require('buffer')

/*

−32000 to −32099	Server error	Reserved for implementation-defined server errors
{"jsonrpc": "2.0", "error": {"code": -32600, "message": "Invalid Request"}, "id": null}
{"jsonrpc": "2.0", "error": {"code": -32601, "message": "Method not found"}, "id": 2},
{"jsonrpc": "2.0", "error": {"code": -32602, "message": "Invalid params", "data": "Missing required parameter: subtrahend"}, "id": 2}
{"jsonrpc": "2.0", "error": {"code": -32603, "message": "Internal error"}, "id": 4}
{"jsonrpc": "2.0", "error": {"code": -32700, "message": "Parse error"}, "id": null}

// Maybe schemas ...    https://json-rpc.dev/docs

https://github.com/modelcontextprotocol/modelcontextprotocol/tree/main/schema/2026-07-28
https://modelcontextprotocol.io/docs/2026-07-28/getting-started/intro

*/

// // The names of rooms which are automatically created by the system
// #define BASEROOM		"Lobby"
// #define MAILROOM		"Mail"
// #define SENTITEMS		"Sent Items"   // also for users
// #define AIDEROOM		"Aide"
// #define USERCONFIGROOM		"My Citadel Config"
// #define USERCALENDARROOM	"Calendar"
// #define USERTASKSROOM		"Tasks"
// #define USERCONTACTSROOM	"Contacts"
// #define USERNOTESROOM		"Notes"
// #define USERDRAFTROOM		"Drafts"
// #define USERTRASHROOM		"Trash"
// #define PAGELOGROOM		"Sent/Received Pages"
// #define SYSCONFIGROOM		"Local System Configuration"
// #define SMTP_SPOOLOUT_ROOM	"__CitadelSMTPspoolout__"
// #define ADDRESS_BOOK_ROOM	"Global Address Book"


// Handle some of the macro named rooms
// void convert_room_name_macros(char *towhere, size_t maxlen) {
// 	if (!strcasecmp(towhere, "_BASEROOM_")) {
// 		safestrncpy(towhere, config_get_str("c_baseroom"), maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_MAIL_")) {
// 		safestrncpy(towhere, MAILROOM, maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_TRASH_")) {
// 		safestrncpy(towhere, USERTRASHROOM, maxlen);
// 	}

// 	else if (!strcasecmp(towhere, "_DRAFTS_")) {
// 		safestrncpy(towhere, USERDRAFTROOM, maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_BITBUCKET_")) {
// 		safestrncpy(towhere, config_get_str("c_twitroom"), maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_CALENDAR_")) {
// 		safestrncpy(towhere, USERCALENDARROOM, maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_TASKS_")) {
// 		safestrncpy(towhere, USERTASKSROOM, maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_CONTACTS_")) {
// 		safestrncpy(towhere, USERCONTACTSROOM, maxlen);
// 	}
// 	else if (!strcasecmp(towhere, "_NOTES_")) {
// 		safestrncpy(towhere, USERNOTESROOM, maxlen);
// 	}
// }


/**
 * 
 */
class Attachment {
    constructor(id,title,data) {
        this.id = id
        this.title = title
        this.data = data
    }
}


/* 
"get-mail"
"store-mail"
"remove-mail"
"send-mail"
"store-draft"
"get-contacts"
"store-contact"
"remove-contact"
*/

/**
 * 
 *  
 */
class LocalCacheStorage {

    constructor(prev_cache,conf) {
        this.conf = conf
        this.mail_interface = false
        this.all_storage_classes = {
            'inbox' : {},
            'sent' : {},
            'drafts' : {},
            'spam' : {},
            'notify' : {},
            'trash' : {},
            'blog' : {},
            'source' : {},
            'contacts' : {}
        }
        this.current_paging = {
            'inbox' : {},
            'sent' : {},
            'drafts' : {},
            'spam' : {},
            'notify' : {},
            'trash' : {},
            'blog' : {},
            'source' : {},
            'contacts' : {}
        }

        this.server_token_name = {
            'inbox' : "_MAIL_",     // should consider that all mail may contain spam and notification (as a mail type)
            'sent' : "Sent Items",
            'drafts' : "_DRAFTS_",
            'spam' :  "_MAIL_",     // has to change  -- this is a mail classification... 
            'notify' :  "_MAIL_",   // has to change
            'trash' : "_TRASH_",
            'blog' : "_BLOG_",
            'source' : "_SOURCE_",
            'contacts' : "_CONTACTS_"       // citadel likes to make a contact be an email...
        }

        this.draft_recipients = {}
        //
        if ( prev_cache ) {
            for ( let a_class in this.all_storage_classes ) {
                if ( prev_cache[a_class] ) {
                     this.all_storage_classes[a_class] = prev_cache[a_class]
                }
            }
            this.draft_recipients = prev_cache.draft_recipients   // an object mapping draft id's to recipients
        }

        this.user_info = false
        this.jwt = false
        this.repo_session = false
        this.mail_interface = false
    }


    set_user_info(u_info) {
        this.user_info = u_info
    }

    set_user_info_password(pass) {
        if ( this.user_info ) {
            this.user_info.pass = pass
        }
    }

    get_user_info() {
        return this.user_info
    }

    get_user_info_password() {
        return this.user_info?.pass
    }

    set_jwt(jwt) {
        this.jwt = jwt
    }


    async jwt_login() {
        if ( this.jwt && this.mail_interface ) {
            let user_again = await this.mail_interface.authenticate_JWT(this.jwt)
            this.repo_session = user_again
        }
    }


    server_token_name(mtype) {
        return this.server_token_name[mtype]
    }


    async set_mail_interface(mail_server_interface_class) {
        try {
            let mail_server_interface = new mail_server_interface_class()
            await mail_server_interface.initialize(this.conf)
            this.mail_interface = mail_server_interface
        } catch (e) {
            console.log(e)
        }
    }


    async login_setup(user,pass) {
        if ( this.mail_interface ) {
            await this.mail_interface.user(user)
            await this.mail_interface.password(pass)
            //
            let jwt = await this.mail_interface.generate_JWT()
            this.set_jwt(jwt)
            return true
        }
        return false
    }

    /**
     * 
     * @param {array} mail_list 
     */
    store_mails(mtype,mail_list) {
        let mail_set = this.all_storage_classes[mtype]
        if ( mail_set ) {
            for ( let m of mail_list ) {
                mail_set[m.id] = structuredClone(m)
            }
        }
    }


    /**
     * 
     * @param {object} contact_object 
     */
    remove_mails(mtype,mail_id_list) {
        let mail_set = this.all_storage_classes[mtype]
        if ( mail_set ) {
            for ( let id of mail_id_list ) {
                delete mail_set[id]
            }
        }
    }


    /**
     * 
     * @param {string} mtype 
     * @param {string} dst_type 
     * @param {Array} mail_id_list 
     */
    move_mails(mtype,dst_type,mail_id_list) {
        let mail_object_list = this.get_id_emails(mtype,mail_id_list)
        this.remove_mails(mtype,mail_id_list)
        this.store_mails(dst_type,mail_object_list)
    }


    /**
     * 
     * @param {string} mtype 
     * @returns {Array}
     */
    get_emails(mtype) {
        let mail_set = this.all_storage_classes[mtype]
        if ( mail_set ) {
            return Object.values(mail_set)
        }

        console.log(mtype)
        return []
    }


    /**
     * 
     * @param {string} mtype 
     * @returns {Array}
     */
    get_emails_ids(mtype) {
        let mail_set = this.all_storage_classes[mtype]
        return Object.keys(mail_set)
    }


    /**
     * 
     * @param {string} mtype 
     * @returns 
     */
    get_id_emails(mtype,mail_id_list) {
        let mail_set = this.all_storage_classes[mtype]
        let mail_list = []
        for ( let mid of mail_id_list ) {
            if ( mail_set[mid] ) {
                mail_list.push(mail_set[mid])
            }
        }
        return mail_list
    }



    /**
     * 
     * @param {object} contact_list 
     */
    async store_contacts(contact_list) {
        let contact_set = this.all_storage_classes['contacts']
        if ( contact_set ) {
            for ( let c of contact_list ) {
                contact_set[c.id] = structuredClone(c)
                if ( this.mail_interface ) {
                    await this.mail_interface.add_contact(contact_set[c.id])   // EXAMPLE
                }
            }
        }
    }


    /**
     * 
     * @param {object} contact_object 
     */
    remove_contact(contact_object) {
        let contact_set = this.all_storage_classes['contacts']
        let id = contact_object.id
        if ( contact_set[id] ) {
            delete contact_set[id]
        }
    }


    /**
     * 
     * @returns {Array}
     */
    get_contacts() {
        if ( this.mail_interface ) {
            this.cit_synch_load('contacts')
        }
        let contact_set = this.all_storage_classes['contacts']
        return Object.values(contact_set)
    }

    /**
     * 
     * @returns {Array}
     */
    get_contacts_ids() {
        if ( this.mail_interface ) {
            this.cit_synch_load('contacts')
        }
        let contact_set = this.all_storage_classes['contacts']
        return Object.keys(contact_set)
    }

    // --- cit synching

    // alway moved from drafts to sent... 
    /**
     * Theoretically, all the emails going through send have recipients.
     * Most likely, the objects in the list have been taken out of 'Drafts'.
     * 
     * @param {Array} mail_obj_list 
     */
    async send_mails(mail_obj_list) {
        let promises = []
        for ( let mobj of mail_obj_list ) {
            promises.push(this.mail_interface.post_message(mobj))
        }
        await Promise.allSettled(promises)
    }

    /**
     * 
     *  Store to drafts, but keep the following fields in cache...
     * 
     *  "recipient" : "",
     *  "cc" : "", 
     *  "bcc" : "",
     * 
     *  The recipients are stored for drafts and deleted from the message itself.
     *  That is because, an citadel.org mail server stored messages in rooms (local DB) only if the recipients are not listed.
     *  Later, the recipients must be reattached to the message object for use by the client.
     * 
     * @param {object} mail_obj 
     */
    async store_draft(mail_obj) {
        //
        if ( !(this.draft_recipients[mail_obj.id]) ) {
            this.draft_recipients[mail_obj.id] = {}
        }
        let recips = this.draft_recipients[mail_obj.id]
        if ( mail_obj.recipient ) {
            recips.recipient = mail_obj.recipient
            delete mail_obj.recipient
        }
        if ( mail_obj.cc ) {
            recips.cc = mail_obj.cc
            delete mail_obj.cc
        }
        if ( mail_obj.bcc ) {
            recips.bcc = mail_obj.bcc
            delete mail_obj.bcc
        }
        //
        await this.mail_interface.goto_room('drafts')
        await this.mail_interface.post_message(mail_obj)
    }

    /**
     * The recipients of a draft have been stored.
     * 
     * @param {object} mail_obj 
     */
    recall_draft_recipients(mail_obj) {
        let recips = this.draft_recipients[mail_obj.id]
        if ( recips ) {
            mail_obj.recipient = recips.recipient ? recips.recipient : ""
            mail_obj.cc = recips.cc ? recips.cc : ""
            mail_obj.bcc = recips.bcc ? recips.bcc : ""
        }
    }

    /**
     * The best use case for this is that a draft message is being put into trash (not delivered).
     * In that case, the recipients can be deleted from memory. The user will not be able to reconstruct
     * the previously written list of recipients in this case.
     * 
     * However, if the calling methods store the object at draft_recipients[mid] in a field named differently than the
     * three fields know to the citadel.org mail server, then then the user interface can provide code to restore
     * recipients from that field (in case it is moved from trash).
     * 
     * @param {Array} mail_id_list 
     */
    drop_recipients_of_msgs(mail_id_list) {
        for ( let mid of mail_id_list ) { 
            if ( this.draft_recipients[mid] ) {
                delete this.draft_recipients[mid]
            }
        }
    }

    /**
     * 
     * @param {string} mtype - where the message currently resides
     * @param {string} salvage_field - the name of a field that the client program can pull recipients from (just in case)
     * @param {Array} mail_id_list - list of mail ids
     */
    salvage_recipients_of_msgs(mtype,salvage_field,mail_id_list) {
        for ( let mid of mail_id_list ) { 
            if ( this.draft_recipients[mid] ) {
                let draft_recipients = this.draft_recipients[mid]
                let mobj_map = this.all_storage_classes[mtype]
                if ( mobj_map ) {
                    let mobj = mobj_map[mid]
                    if ( mobj ) {
                        mobj[salvage_field] = draft_recipients
                    }
                }
            }
        }
    }

    /**
     * 
     * @param {string} mtype 
     */
    async cit_synch_load(mtype) {
        await this.mail_interface.goto_room(this.server_token_name(mtype))
        let mail_list = await this.mail_interface.get_messages("ALL")
        this.store_mails(mtype,mail_list)
    }


    /**
     * 
     * @param {string} mtype 
     * @param {string} id 
     */
    async del_from_storage(mtype,id) {
        await this.user_data[user]?.mail_interface?.goto_room(this.server_token_name(mtype))
        await this.user_data[user]?.mail_interface?.delete_message(id)
    }

    /**
     * 
     * @param {string} mtype 
     * @param {object} mail_obj 
     * @param {boolean} dogo 
     */
    async add_to_storage(mtype,mail_obj,dogo = false) {
        if ( dogo ) {
            await this.mail_interface.goto_room(this.server_token_name(mtype))
        }
        await this.mail_interface.post_message(mail_obj)
    }

    /**
     * 
     * @param {string} mtype 
     * @param {Array} mail_list 
     */
    async add_list_to_storage(mtype,mail_list) {
        await this.mail_interface.goto_room(this.server_token_name(mtype))
        for ( let mobj of mail_list ) {
            await this.add_to_storage(mtype,mobj)
        }
    }
}


/**
 * 
 */
class MailRepoBridgeOps {
    
    constructor(conf,user_db,mail_server_interface_class,admin) {
        //
        this.conf = conf
        //
        this.mail_bridge_class = mail_server_interface_class
        this.admin = admin
        //
        this.sim_date = new Date()
        //
        this.largest_id = 100
        this.user_data = structuredClone(user_db)
        
        this.initialize_user_caches()
        //
        this.messages_sent = true

        let cat_list = this.mail_classes()

        for ( let user in user_db ) {
            for ( let cat of cat_list ) {
                if ( cat === "contacts" ) {
                    this.add_simulation_test_contacts(user,cat)
                    continue
                }
                this.add_simulation_test_data(user,cat)
            }
            this.add_websocket_sim_data(user)
        }

        let cr = conf.contact_rooms
        if ( typeof cr === "string" ) {
            cr = [cr]
        }
        if ( !(Array.isArray(cr)) ) {
            cr = false
        }

        if ( Array.isArray(cr) && !(cr.includes("copious")) ) {
            cr.unshift("copious")
        }

        this.contact_rooms = cr ? ["copious"] : cr
    }


    /*
        this.recipient = recipient
        this.anonymous = 0
        this.type = type
        this.subject = subject
        this.author = author            // GVSN this is the post name in the docs
        this.start_chat_mode = 0
        this.cc_recipients = ""
        this.bcc_recipients = ""
        this.exclusive_id = ""          // if supplied the message is auto deleted (only in wiki rooms)
        this.author_email = ""          // GVEA
        this.references = ""

        "sender" : "richard@myhost.local", 
        "category" : "",
        "subject" : "", 
        "recipient" : "",
        "cc" : "", "bcc" : "",
        "date" : date.toLocaleString(), 
        "timestamp" : date.getTime(),
        "text" : "edit this message",

    */

    translate_to_bridge_type(mail_object) {
        let update_object = {
            "author" : mail_object.sender.replaceAll('_',''),
            "type" : 0,
            "anonymous" : 0,
            "subject" : mail_object.subject,
            "start_chat_mode" : 0,
            "cc_recipients" : "",
            "bcc_recipients" : "",
            "author_email" : `${mail_object.sender}@of-this.world`,
            "references" : "",
            "text" : mail_object.text
        }

        return update_object
    }


    /**
     * 
     * @returns {array} -- A list of mail classes assumed prior to any user specification.
     */
    mail_classes() {
        return ['inbox', 'sent', 'drafts', 'spam', 'notify', 'trash', 'blog', 'source', 'contacts']
    }

    async existing_user(user_name) {
        let data = await this.admin.query_username(user_name)
        if ( typeof data === "string" ) {
            let stats = await this.admin.aide_get_user_parameters(user_name)
            return stats
        }
        return false
    }



    async add_user(user_info,prev_messages = false) {
        let user = user_info.name
        if ( (this.user_data[user] === undefined) || (this.user_data[user].cache === undefined) || !(this.user_data[user].cache.jwt) ) {
            if ( this.user_data[user] === undefined ) {
                this.user_data[user] = {}            
            }
            let pass = false
            let user_cache = false
            let exiting_user = await this.existing_user(user)
            //
            if ( this.user_data[user].cache === undefined ) {
                user_cache = new LocalCacheStorage(prev_messages,this.conf)
                this.user_data[user].cache = user_cache
                await user_cache.set_mail_interface(this.mail_bridge_class)
                //
                if ( exiting_user ) {
                    pass = exiting_user.password
                } else {
                    pass = user_info.ucwid
                    let pass_bytes = Buffer.from(pass)
                    let random = crypto.randomBytes(pass.length)
                    //
                    let store_uinfo = structuredClone(user_info)
                    store_uinfo.random = random.toString('base64url')
                    //
                    for ( let i = 0; i < pass_bytes.length; i++ ) {
                        pass_bytes[i] = pass_bytes[i] ^ random[i]
                    }
                    //
                    pass_bytes = crypto.hash('sha256',pass_bytes)
                    pass = pass_bytes.toString('base64url')
                    pass = pass.substring(0,30)         // this is specifically for user passwords shorter than 32 bytes
                    //
                    store_uinfo.pass = pass
                    user_cache.set_user_info(store_uinfo)
                }
            } else {
                user_cache = this.user_data[user].cache // missing jwt
                pass = user_cache.get_user_info_password()
                if ( !(pass) ) {
                    pass = exiting_user.password                    
                    user_cache.set_user_info_password(pass)
                }
            }
            //
            if ( this.admin ) {
                if ( !(exiting_user) ) {
                    await this.admin.admin_create_user(user,pass)
                }
                await user_cache.login_setup(user,pass)      // logs the user in and gets the jwt for later...
            }
        } else {
            let user_cache = this.user_data[user].cache
            user_cache.jwt_login()
        }
    }


    async login_user(user_info) {
        let user = user_info.name
        let user_cache = this.user_data[user].cache
        if ( user_cache ) {
            await user_cache.jwt_login()
        }
    }


    /**
     * 
     * @param {object} node_cit -- node-citadel class instance
     */
    initialize_user_caches() {
        if ( typeof this.user_data === "object" ) {
            for ( let user in this.user_data ) {
                let prev_messages = this.user_data[user]?.mail_cache
                if ( typeof prev_messages !== 'object' ) prev_messages = false
                this.add_user(user,prev_messages)
            }
        }
    }

    //
    //     "error": {
    //         "code": -32601,
    //         "message": "Method not found"
    //     },



    get_next_id() {
        this.largest_id++
        return this.largest_id
    }



    /**
     * 
     * @param {*} user 
     * @param {*} mtype 
     */
    add_simulation_test_data(user,mtype) {
        //
        let bunch_of_mails = [
            { "id" : 1, "sender" : "mail@a.com", "subject" : "this is 1 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "category" : "inbox",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "attachments" : [],
                            "text" : "got 1 message that might have some text", "_count_edits" : 1, "_saved_updates" : [] },
            { "id" : 1, "sender" : "mail@s.com", "subject" : "this is 2 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "category" : "inbox",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "attachments" : [],
                            "text" : "got 2 message that might have some text", "_count_edits" : 1, "_saved_updates" : [] },
            { "id" : 1, "sender" : "mail@d.com", "subject" : "this is 3 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "category" : "inbox",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "attachments" : [],
                            "text" : "got 3 message that might have some text", "_count_edits" : 1, "_saved_updates" : [] },
            { "id" : 1, "sender" : "mail@f.com", "subject" : "this is 4 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "category" : "inbox",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "attachments" : [],
                            "text" : "got 4 message that might have some text", "_count_edits" : 1, "_saved_updates" : [] },
            { "id" : 1, "sender" : "mail@g.com", "subject" : "this is 5 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "category" : "inbox",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "attachments" : [],
                            "text" : "got 5 message that might have some text", "_count_edits" : 1, "_saved_updates" : [] },
        ]

        let new_mail_bunch = bunch_of_mails

        for ( let m of new_mail_bunch ) {
            m.id = this.get_next_id()
            //
            let d = new Date()
            m.date = d.toLocaleString()
            m.timestamp = d.getTime()
            m.category = mtype
            if ( mtype === 'blog' ) {
                m.created_when = d.toLocaleString()
                m.updated_when = d.toLocaleString()
                m. description = "this is a test"
                m.score = 1.0,
                m.keys =  "sensless,common,often"
            }
        }
        if ( (mtype === "drafts") || (mtype === "sent") ) {
            for ( let m of new_mail_bunch ) {
                let recip = m.recipient
                m.recipient = m.sender
                m.sender = recip
            }
        }

        let j = 0
        for ( let m of new_mail_bunch ) {
            let a1 = new Attachment(this.get_next_id(),`at-test ${j++}`,"This is a test of the attachments")
            m.attachments.push(a1)
            let a2 = new Attachment(this.get_next_id(),`at-test ${j++}`,"This is a test of more attachments")
            m.attachments.push(a2)
        }

        this.user_data[user].cache.store_mails(mtype,new_mail_bunch)
    }



    async add_simulation_test_contacts(user,cat) {
        let bunch_of_contacts = [
            { "id" : 1, "email" : "mail@a.com", "name" : "this is 1 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "text" : "got 1 contact that might have some text", "_count_edits" : 0, "_saved_updates" : []  },
            { "id" : 1, "email" : "mail@s.com", "name" : "this is 2 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "text" : "got 2 contact that might have some text", "_count_edits" : 0, "_saved_updates" : [] },
            { "id" : 1, "email" : "mail@d.com", "name" : "this is 3 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "text" : "got 3 contact that might have some text", "_count_edits" : 0, "_saved_updates" : [] },
            { "id" : 1, "email" : "mail@f.com", "name" : "this is 4 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "text" : "got 4 contact that might have some text", "_count_edits" : 0, "_saved_updates" : [] },
            { "id" : 1, "email" : "mail@g.com", "name" : "this is 5 test", "date" : this.sim_date.toLocaleString(), "timestamp" : this.sim_date.getTime(),
                            "text" : "got 5 contact that might have some text", "_count_edits" : 0, "_saved_updates" : [] },
        ]
       // 
        let new_contact_bunch = structuredClone(bunch_of_contacts)
        for ( let c of new_contact_bunch ) {
            c.id = this.get_next_id()
            //
            let d = new Date()
            c.date = d.toLocaleString()
            c.timestamp = d.getTime()
            c._count_edits = 1
        }

        await this.user_data[user].cache.store_contacts(new_contact_bunch)
    }


    add_websocket_sim_data(user) {
        // TESTING
        let date = new Date()
        let start_id_for_testing = 1;
        let one_mail =  {   "id" : start_id_for_testing++, "sender" : "mail@b.com", 
                            "subject" : "this is a test",
                            "recipient" : "richard@myhost.local",
                            "cc" : "",
                            "date" : date.toLocaleString(),
                            "timestamp" : date.getTime(),
                            "category" : "inbox",
                            "text" : "every message might have some text",
                            "attachments" : [],
                            "_count_edits" : 1, "_saved_updates" : [] 
                        }

        let one_sent =  { "id" : start_id_for_testing++,
                            "recipient" : "mail@b.com", "subject" : "this is a test",
                            "cc" : "",
                            "sender" : "richard@myhost.local",
                            "date" : date.toLocaleString(),
                            "category" : "sent",
                            "timestamp" : date.getTime(),
                            "text" : "sent message that might have some text",
                            "attachments" : [],
                            "_count_edits" : 1, "_saved_updates" : []
                        }


        let one_drafts =  { "id" : start_id_for_testing++, "recipient" : "mail@b.com", "subject" : "this is a test",
                            "cc" : "",
                            "sender" : "richard@myhost.local",
                            "date" : date.toLocaleString(),
                            "timestamp" : date.getTime(),
                            "category" : "drafts",
                            "text" : "wrote message that might have some text",
                            "attachments" : [],
                            "_count_edits" : 1, "_saved_updates" : [] 
                        }


        let one_contact = {   "id" : start_id_for_testing++, "email" : "mail@b.com", 
                        "name" : "Samkin Napkin",
                        "date" : date.toLocaleString(),
                        "timestamp" : date.getTime(),
                        "text" : "some kid in L.A.",
                        "_count_edits" : 1, "_saved_updates" : [] 
                    }
        

        let one_blog =  { "id" : start_id_for_testing++, "recipient" : "mail@b.com", "subject" : "this is a test",
                            "cc" : "",
                            "sender" : "richard@myhost.local",
                            "date" : date.toLocaleString(),
                            "timestamp" : date.getTime(),
                            "created_when" : date.toLocaleString(),
                            "updated_when" : date.toLocaleString(),
                            "description" : "this is a test",
                            "score" : 1.0,
                            "keys" : "sensless,common,often",
                            "category" : "blog",
                            "text" : "wrote message that might have some text",
                            "attachments" : [],
                            "_count_edits" : 1, "_saved_updates" : [] 
                        }
    
        let one_source =  { "id" : start_id_for_testing++, "recipient" : "mail@b.com", "subject" : "this is a test",
                            "cc" : "",
                            "sender" : "richard@myhost.local",
                            "date" : date.toLocaleString(),
                            "timestamp" : date.getTime(),
                            "created_when" : date.toLocaleString(),
                            "updated_when" : date.toLocaleString(),
                            "description" : "this is a test",
                            "score" : 1.0,
                            "keys" : "sensless,common,often",
                            "category" : "source",
                            "text" : "wrote message that might have some text",
                            "attachments" : [],
                            "_count_edits" : 1, "_saved_updates" : [] 
                        }

        this.websocket_test_data = {
            "inbox" : [one_mail],
            "drafts"  : [one_drafts],
            "sent" : [one_sent],
            "contacts" : [one_contact],
            "blog" : [one_blog],
            "source" : [one_source]
        }

    }


    /**
     * 
     * @param {object} params 
     * @returns {Array}
     */
    async gather_and_output_emails(params) {
        //
        let mtype = params.mail_type
        if ( mtype === undefined ) {
            mtype = params.blg_entry_type
        }
        let user = params.user

        if ( this.user_data[user] ) {
            // await this.user_data[user].cit_synch_load(mtype)
            //
            if ( params.id_only ) {
                return this.user_data[user]?.cache.get_emails_ids(ctype)
            } else {
                let emails = this.user_data[user]?.cache.get_emails(mtype)
                if ( mtype === 'drafts' ) {
                    for ( let mail_obj of emails ) {
                        this.user_data[user]?.recall_draft_recipients(mail_obj)
                    }
                }
                return emails
            }
        }
        //
    }


    /**
     * 
     * @param {object} params 
     * @returns 
     */
    async gather_and_output_contacts(params) {
        let user = params.user
        let contacts = false
        if ( params.id_only ) {
            contacts = this.user_data[user].cache.get_contacts_ids()
        } else {
            contacts = this.user_data[user].cache.get_contacts()
        }
        return contacts
    }


    /**
     * 
     * @param {string} id 
     * @param {string} method 
     * @param {any} params 
     * @returns {object}
     */
    async handle_rpc(method,params) {
        //
        let results = {
            "error" : {"code": -32601, "message": "Method not found"}
        }
        //
        switch (method) {
            case "get-mail" : { 
                results = {
                    "result" : await this.gather_and_output_emails(params)
                }
                break;
            }
            case "store-mail" : {
                let mail_list = params.params
                if ( mail_list && Array.isArray(mail_list) && mail_list.length ) {
                    let mtype = params.mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        this.user_data[user].cache.store_mails(mtype,mail_list)
                        await this.user_data[user].cache.add_list_to_storage(mtype,mail_list)
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }
            case "remove-mail" :  {
                let mail_list = params.params
                if ( mail_list && Array.isArray(mail_list) && mail_list.length ) {
                    let mtype = params.mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        this.user_data[user].cache.remove_mails(mtype,mail_list)
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }
            case "send-mail" :  {
                let mail_obj_list = params.params
                if ( mail_obj_list && Array.isArray(mail_obj_list) && mail_obj_list.length ) {
                    let mtype = 'drafts'
                    let dst_type = 'sent'
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        let mail_id_list = mail_obj_list.map(obj => { return obj.id })
                        await this.user_data[user].cache.send_mails(mail_obj_list)
                        this.user_data[user].cache.salvage_recipients_of_msgs(mtype,salvage_field,mail_id_list)
                        this.user_data[user].cache.drop_recipients_of_msgs(mail_id_list)
                        this.user_data[user].cache.move_mails(mtype,dst_type,mail_id_list)
                        // not clear if this next line needs to be called... 
                        await this.user_data[user].cache.mail_interface?.move_message_list(mail_id_list,dst_type)
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }

            case "move-mail" : {
                let mail_id_list = params.params
                if ( mail_id_list && Array.isArray(mail_id_list) && mail_id_list.length ) {
                    let mtype = params.mail_type
                    let dst_type = params.to_mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        if ( mtype === "drafts" ) {
                            this.user_data[user].cache.salvage_recipients_of_msgs(mtype,salvage_field,mail_id_list)
                            this.user_data[user].cache.drop_recipients_of_msgs(mail_id_list)
                        }
                        this.user_data[user].cache.move_mails(mtype,dst_type,mail_id_list)
                        await this.user_data[user].cache.mail_interface?.move_message_list(mail_id_list,dst_type)
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }

            case "store-draft" :  {
                let mail_object = params.params
                if ( mail_object ) {
                    mail_object = this.translate_to_bridge_type(mail_object)
                    let mtype = params.mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        this.user_data[user].cache.store_mails(mtype,[mail_object])
                        await this.user_data[user].cache.store_draft(mail_object)
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }
            case "get-contacts" :  {
                results = {
                    "result" :  await this.gather_and_output_contacts(params)
                }
                break;
            }
            case "store-contact" :  {
                let contact_object = params.params
                if ( contact_object ) {
                    // let mtype = params.mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        await this.user_data[user].cache.store_contacts([contact_object])
                        results = {
                            "result" : true
                        }
                    }
                }
                break;
            }
            case "remove-contact" :  {
                 let contact_object = params.params
                if ( contact_object ) {
                    // let mtype = params.mail_type
                    let user = params.user
                    if ( this.user_data[user] !== undefined ) {
                        this.user_data[user].cache.remove_contact(contact_object)
                        await this.user_data[user].cache.del_from_storage('contacts',contact_object.id)
                        results = {
                            "result" : true
                        }
                    }
                }
               break;
            }
        }

        // ---- ---- ---- ---- ---- ----
        // //
        // ---- ---- ---- ---- ---- ----
        return results
    }


    /**
     * 
     * 'static.contact_message' -- a particular type of post that goes to the contact room of a concern (from front page)
     * 'static.posts'           -- 
     * 'static.contacts'        -- in particular a contact made by a copious-mail interface (a human page app)
     * 
     * @param {string} table 
     * @param {string} method 
     * @param {object} params 
     */
    async store_item(table,method,params)  {
        let results = {
            "error" : {"code": -32601, "message": "Method not found"}
        }

        if ( method && params ) {
            switch (table) {
                case "contact_message" : {      // this is mail deliver to a room that is the designated front-page contact room
                    let concern = params.concern
                    if ( !(concern) || this.contact_rooms.includes(concern) ) {
                        let room_addr = concern ? `${concern}-contacts` : "copious-contacts"
                        params.user = room_addr
                        return await this.handle_rpc("store-mail",params)
                    }
                    break;
                }
                case "messages" : {     // part of mu-lite
                    let mtype = params.mail_type
                    if ( ['drafts','contacts'].includes(mtype) ) {
                        if ( mtype === 'drafts' ) {
                            return await this.handle_rpc("store-draft",params)
                        } else if ( mtype === 'contacts' ) {            // a user contact v.s. the contact room for front page contacts
                            return await this.handle_rpc("store-mail",params)
                        }
                    } else {
                        return await this.handle_rpc("store-mail",params)
                    }
                    break;
                }
                case "users" : {
                    if ( method === "store" ) {
                        await this.add_user(params)
                    } else if ( method === "login" ) {
                        await this.login_user(params)
                    } else if ( method === "update" ) {
                        // ----
                    }
                    break;
                }
            }

        }

        return results
    }

    

    /**
     * 
     * 'static.contact_message' -- a particular type of post that goes to the contact room of a concern (from front page)
     * 'static.posts'           -- 
     * 'static.contacts'        -- in particular a contact made by a copious-mail interface (a human page app)
     * 
     * @param {string} table 
     * @param {string} method 
     * @param {object} params 
     */
    async get_items(table,id_only,method,params)  {
        let results = {
            "error" : {"code": -32601, "message": "Method not found"}
        }

        if ( method && params ) {
            params.id_only = id_only
            switch (table) {
                case "contact_message" : {      // this is mail deliver to a room that is the designated front-page contact room
                    let concern = params.concern
                    if ( !(concern) || this.contact_rooms.includes(concern) ) {
                        let room_addr = concern ? `${concern}-contacts` : "copious-contacts"
                        params.user = room_addr
                        return await this.handle_rpc("get-mail",params)
                    }
                    break;
                }
                case "messages" : {     // part of mu-lite
                    let mtype = params.mail_type
                    if ( ['drafts','contacts'].includes(mtype) ) {
                        if ( mtype === 'drafts' ) {
                            return await this.handle_rpc("get-draft",params)
                        } else if ( mtype === 'contacts' ) {            // a user contact v.s. the contact room for front page contacts
                            return await this.handle_rpc("get-contacts",params)  // plural
                        }

                    } else {
                        return await this.handle_rpc("get-mail",params)
                    }
                }
            }

        }

        return results
    }


    /**
     * 
     * @param {*} table 
     * @param {*} params 
     * @returns 
     */
    async remove_items(table,params) {
        //
        let results = {
            "error" : {"code": -32601, "message": "Method not found"}
        }

        let method = "remove-contact"
        method = "remove-mail" 


        if ( method && params ) {
            switch (table) {
                case "contact_message" : {
                    let concern = params.concern
                    if ( !(concern) || this.contact_rooms.includes(concern) ) {
                        let room_addr = concern ? `${concern}-contacts` : "copious-contacts"
                        params.user = room_addr
                        return await this.handle_rpc("remove-contact",params)
                    }
                    break;
                }
                case "messages" : {
                    let mtype = params.mail_type
                    if ( ['contacts'].includes(mtype) ) {
                        return await this.handle_rpc("remove-contact",params)
                    } else {
                        return await this.handle_rpc("remove-contact",params)
                    }
                }
            }
        }

        return results
    }

    //
    /**
     * 
     * @param {string} method 
     * @param {any} params 
     * @returns {boolean}
     */
    handle_rpc_notify(method,params) {
        return true
    }


    /**
    * 
    * @returns {object|string}
    */ 
    sendable_proc_data() {      // should be an update on emails, etc.
        return (new Date()).toLocaleString()
    }


    /**
     * 
     * @returns {object|boolean}
     */
    async ws_handle_user_update_req(mail_req) {
        let sendable = this.websocket_test_data
        let op_message = {
            "op" : "all-updates",
            "data" : sendable
        }
        return op_message
    }

    /**
     * 
     * @returns {object|boolean}
     */
    async ws_data_updates() {
        //
        if ( !(this.messages_sent) ) {
            let sendable = this.websocket_test_data
            let op_message = {
                "op" : "all-updates",
                "data" : sendable
            }
            return op_message
        }
        //
        return false
    }

    /**
     * 
     * @param {boolean} sent 
     */
    update_messages_sent(sent) {
        this.messages_sent = sent
    }


    /**
     * 
     * @param {object} ext_repo_conf 
     */
    file_upload_bridge(ext_repo_conf) {
        // for upload operations ... using the file uploading from the cit server
    }




    /**
     * 
     * @param {object} obj 
     * @returns 
     */
    get_asset_file(obj) {
        let file_name = obj.file
        obj.data = "this is a test: " + file_name
        return true
    }

    /**
     * 
     * @param {object} obj 
     * @
     * 
     * returns 
     */ 
    get_app_file(obj) {
        let file_name = obj.file
        obj.data = "this is a test: " + file_name
        return true
    }

 
    async add_files(data) {
        //
    }

    async update_files(data) {
        //
    }

    async get_active_user(id) {

    }

    async add_active_user(value,new_or_update)  {
        let id = value.id
        if ( id === undefined ) {
            id = value._id
        }
    }

}



module.exports = MailRepoBridgeOps
