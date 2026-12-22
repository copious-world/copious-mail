# copious-mail

This an interface for mail for a user. This is for reading, sending, editing, etc. It should work with more than one back-end and may have unconventional features as bonuses. The interface should be responsive and optionally work within a human-frame.

## client/hosted.html

This is an application page for use as part of the of-this.world frame applications. 

This page contains code that talks to a human frame page, made for humans.

Messages go through the function **tell_frame_page** with codes that direct the human page to a mail iframe message handler. The message handler mostly provides authorization for host requests to go through, or may execute hosts requests on behalf of the mail page. 

The human page may store mail for a user within his indexedDB tables, and the user may save the tables off line. Otherwise, the backed up mail will be stored on a server to which the hosted.html page will be able to send messages. 

The webserver installatino of a hosted.html page shall be found be under copious-mail/index.html on sites made by copious.world. Users of this package  may choose other locations. 

The cusom user directories under **people** within the `/var/www/html` do not have to have a copy of this page. This page is generic and manages data. 

### Mikado.js

This web page is using Mikado.js for listing emails, etc. There are some responsive application windows that are likely to be in vanilla javascript and HTML. 

A more general use of mikado.js is being flushed out in grid-of-things. There has been some dependence on svelte.js, but it may be fading from those packages. 

## node module

There is some library functionality produced with the package. 

It is supposed to make it easy to make a server for the mail organization having to do with envelopes, types of messages, etc. This was thrown together for testing, but it proves useful in stacks closer to production.



### bin directory

The bin directory has web application based in ***polka***, a replacement for ***express.js.***  This is provided for testing. This packages is used within copious-transtion-apps as a DB proxy via the library.  This package does not install a command line command within the linux /usr/bin or other. 

The server can be run by invoking the the *run* command in package.json. The following starts the server:

```
npm run service
```

### lib directory

The top level file ***index.js*** exposes one class, **`MailRepoBridgeOps`**.   This class echos many ops that take place on the hosted.js page.  For instance, a mail may move from *drafts* to *sent*  when a user successfully sends an email. The page tables will update, and a message will be sent to the server in order to carry out the same operation in the DB. 

It is expected that the DB operation will succeed. However, if it does not, then when the page updates or receives data updates, the mail may reappear in its starting place. In other words, the view will reflect the state of the DB sooner or later. 

The contstructor fo r the class has the following parameters: `constructor(conf,user_db,node_cit)`

* **`conf`**     - contains a field `contact_rooms` which is a list of "room" names, that exists to store contact messages (e.g. from a contact form on a web site).  Later, more fields may be added if they are important.

* **`user_db`** - a json DB of users including mail and contacts

* **`mail_server_interface`** - an instance of node-citadel class, which provides JS interfaces to the citadel mail server (groupware server). This can be another class instance as well. 



## Tracing through copious-transition-app with node-citadel

This has to do with the use of citadel mail server as a backend. This version is for running on single node with single core and relatively low memory. 



Look for:

```
SEND MAIL TO SERVER
```

This marks the spot where the mail goes out to the merged igid-captcha server.

The type: `mail_com_object` is a JSON RPC object.

* A call stack:
  do_send_mail_closefader(event) -- closes the mail edit window and calls the following
  |^
  do_send_mail(event)   -- sends one email g_current_email_list_for_op = [g_current_edit_email.id], which is used by the following
  |^
  send_email_list(from) -- from will be 'drafts' in this case
  |^
  send_emails(object_list) -- make a JSONRpc object with the send mail command in it.
  |^
  send_email_operation("send",mail_com_object,g_proxy.link_map.publish_entry)
  |^
1. A request is made to the human page for a response containing a signing key, a transaction token
2. Calls PostData, for a secondary transition...

SERVER SIDE (captcha)

* safe_client_write(msg) -- communication to the citadel server
  
  ```
        let msg = `ENT0 1|` + msgObject.as_parameters()
  ```
  
  |^
* This is a citadel command handlers
  |^
  cit_interface.post_message(mobj) -- a method in node-citadel... 
  |^
  
  ```
    async send_mails(mail_obj_list) {
        let promises = []
        for ( let mobj of mail_obj_list ) {
            promises.push(this.cit_interface.post_message(mobj))
        }
        await Promise.allSettled(promises)
    }
  ```
  
  |^
  case "send-mail" -- changes the mail table locations, then calls the user's send_mail
  |^
* repo_ops.handle_rpc(rpc_obect.method,rpc_obect.params) -- const {MailRepoBridgeOps} = require('copious-mail')
  
  > see file  ./lib/mail_repo_bridge_ops
  > |^
* A method of the static DB called from the captcha merged IGID DB 
  
  ```
    async handle_general_jrpc(rpc_obect) {
        if ( rpc_obect && this.repo_ops ) {
            return await this.repo_ops.handle_rpc(rpc_obect.method,rpc_obect.params)
        }
        return false
    }
  ```
  
  |^
  let state_object = await this.trans_engine.json_rpc_finalizer(post_body?.mail_command)
  |^
  finalize_transition(transition,post_body,elements,req)  -- auth method for an email transition

## mikado usage

DOC IS HERE:

https://github.com/nextapps-de/mikado



npx mikado-compile ./tpl/


## DON'T FORGET

* `send_email_operation`



