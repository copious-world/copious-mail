## METHODS IN USE

The human page apps storage lists on the app page are compatible with 

### Lists in Browser storage

#### In App Compatible with Mikado.js



1. `add_mails`   -- used in testing

2. `add_contacts`

3. `add_emails_to_list`

4. `delete_emails_from_list`

5. `get_list_of_objects`  -- by mtype

6. `add_empty_draft`

7. `add_empty_contact`

8. `sort_mail`

9. `sort_one_or_more`

10. `reverse_mail`

11. `mail_switch_to`

12. `mail_switch_to_event`

##### ATTACHMENTS

1. `add_atts_to_list`

2. `delete_atts_from_list`

3. `clear_atts_list`

### MAIL SERVER COMMUNICATION for storage

Methods that can send a chat object or list of chat objects to  a server and retrieve at any time later.

These messages use **AppJsonRpc** as packaging for the server to pick apart. 

The `cntxt_postData` can be used to wrap this type of object into a ***transition object.*** This is done by sending the jsonRpc message to the human page which will then have a chance to capture data for local storage using indexedDB.

1. `load_a_bunch_of_emails`

2. `load_a_bunch_of_contacts`

3. `add_chats_to_server`

4. `add_emails_to_server`

5. `delete_emails_from_server`

6. `send_emails`

7. `save_mail`

8. `remove_contact_from_server`

9. `save_contact`

#### SEND MAIL COMMANDS

These commands are already routed through the human page. This is just for authorization. Yet, the mail app calls **postData** in order to send data the actual content to the mail server. 

By using cntxt_postData, the post data can be sent through the human page. When the human page gets an email it can take some actions:

1. It can store the mail (in clear form) in the user's indexDB.

2. it can encrypt the message text. (Needs the server public key for cipher sharing)
   
   1. server needs to decrypt the cipher and store it encrypted
   
   2. server needs a public key from recipient

Some community friendly options may be needed.

1. Sending messages beyond the human page rquires help with decryption and key retrieval. 
   
   1. server needs to find stored key for the messages
   
   2. server can decipher the message and send it to wen interface used by recipient
   
   3. can decrypt and send clear message

##### versions of mail servers

1. Citadel groupware... 
   
   1. store encrypted message text. Will be encrypted when the user logs in from the webcit interface. 
   
   2. The user never sees his password. So, cannot use webcit unless they request their password to be sent.
   
   3. Some citadel interfaces should be accessible as apps.



##### routing message through the human page

The method that routes is the following:

* `send_email_operation`
